/**
 * Các màn ngoài màn chương trên điện thoại (390×844, cảm ứng), kiểm lại ở tablet (768×1024, cảm ứng): không cuộn ngang,
 * nút / ô chọn / ô nhập ≥ 44px, mọi thao tác chính làm được bằng chạm — thư viện, tạo series, tải chương bằng nút chọn
 * tệp (không kéo-thả), thẻ chương sửa / xoá, Cài đặt dịch, glossary, Cài đặt (Font, Pipeline, Nhà cung cấp, Người
 * dùng), hộp cập nhật. `E2E_SHOTS_DIR` đặt thì chụp từng màn ở cả hai cỡ vào thư mục đó.
 */

import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { UpdateStatus } from "@mtl/shared/update";
import { expect, type Page, type Route, test } from "@playwright/test";
import { PNG_1PX } from "./fake-worker.ts";
import { apiCommitChapter, login } from "./helpers.ts";

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };
const SHOTS = process.env.E2E_SHOTS_DIR;
const FONT = fileURLToPath(new URL("../../../worker/fonts/Itim-Regular.ttf", import.meta.url));

const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** Nút / ô chọn / ô nhập / link điều hướng đang hiện mà nhỏ hơn 44px (ô nhập chỉ xét chiều cao), dạng đọc được. */
const smallTargets = (page: Page) =>
  page.evaluate(() => {
    const sel = [
      "button",
      "summary",
      "select",
      "a.btn",
      "label.btn",
      "nav a",
      ".shell-top a",
      'input:not([type="checkbox"], [type="radio"], [type="file"], [type="hidden"])',
    ].join(",");
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const field = el.matches("input, select");
      if (r.height < 44 || (!field && r.width < 44)) {
        const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
        out.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return out;
  });

/** Một màn: không cuộn ngang và vùng chạm ≥ 44px ở điện thoại rồi ở tablet; chụp ảnh nếu bật. */
async function checkScreen(page: Page, name: string) {
  for (const [size, viewport] of [
    ["phone", PHONE],
    ["tablet", TABLET],
  ] as const) {
    await page.setViewportSize(viewport);
    expect.soft(await noHorizontalScroll(page), `${name}: cuộn ngang (${size})`).toBe(true);
    expect.soft(await smallTargets(page), `${name}: vùng chạm < 44px (${size})`).toEqual([]);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${size}.png`), fullPage: true, scale: "css" });
  }
  await page.setViewportSize(PHONE);
}

/** Bấm nút chọn tệp đang hiện trong vùng thả và chọn `files` trong hộp chọn tệp của trình duyệt. */
async function pickFiles(page: Page, zone: string, files: { name: string; mimeType: string; buffer: Buffer }[]) {
  const region = page.getByRole("region", { name: zone });
  const picker = region.locator("label.file-pick").filter({ visible: true });
  await expect(picker).toHaveCount(1);
  await expect(picker.getByText("Chọn file…", { exact: true })).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await picker.tap();
  await (await chooser).setFiles(files);
}

const png = (name: string) => ({ name, mimeType: "image/png", buffer: PNG_1PX });

test("library → new series → upload with the file button → chapter cards → edit and delete, by touch", async ({
  page,
}) => {
  await login(page);
  // Điện thoại không kéo-thả file: dải thả nói "chọn", chỉ có nút chọn file (trình duyệt điện thoại không chọn folder).
  const strip = page.getByRole("region", { name: "Tạo chương mới" });
  await expect(strip.getByText("Tạo chương mới từ ảnh hoặc ZIP")).toBeVisible();
  await expect(strip.getByText("Thả ảnh / ZIP")).toBeHidden();
  await checkScreen(page, "home");

  await page.getByRole("button", { name: "+ Series" }).tap();
  const dialog = page.getByRole("dialog", { name: "Tạo series mới" });
  await dialog.getByLabel("Tên series").fill("Series điện thoại");
  await checkScreen(page, "home-new-series");
  await dialog.getByRole("button", { name: "Tạo series" }).tap();
  await expect(page.getByRole("heading", { name: "Series điện thoại" })).toBeVisible();
  await checkScreen(page, "series-empty");

  // Tải chương bằng nút chọn tệp; giữ ảnh lên storage tới khi đã xem drawer Hoạt động.
  const held: Route[] = [];
  let hold = true;
  await page.route(
    (url) => url.pathname.startsWith("/files/"),
    (route) => {
      if (hold && route.request().method() === "POST") held.push(route);
      else void route.continue();
    },
  );
  await pickFiles(page, "Thêm chương tiếp theo", [png("1.png"), png("2.png")]);
  await expect(page).toHaveURL(/\/s\/.+\/c\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  const seriesId = new URL(page.url()).pathname.split("/")[2] ?? "";
  await expect.poll(() => held.length).toBeGreaterThan(0);

  // Quay lại trong app (không tải lại trang): app shell có nút Hoạt động khi còn đang tải.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Series điện thoại" })).toBeVisible();
  await page.getByRole("button", { name: /^Hoạt động/ }).tap();
  const activity = page.getByRole("dialog", { name: "Hoạt động" });
  await expect(activity.locator(".drawer-item", { hasText: "Chương 1" })).toBeVisible();
  await checkScreen(page, "activity-drawer");
  await activity.getByRole("button", { name: "Đóng" }).tap();
  hold = false;
  for (const r of held.splice(0)) await r.continue();
  await expect(page.getByRole("button", { name: /^Hoạt động/ })).toHaveCount(0, { timeout: 30_000 });

  for (const n of ["2", "3", "4"]) await apiCommitChapter(page, n, seriesId);
  await page.reload();
  const chapters = page.getByRole("region", { name: "Chương", exact: true });
  await expect(chapters.getByRole("link", { name: "Mở chương 4" })).toBeVisible();
  await checkScreen(page, "series-grid");

  await chapters.getByRole("button", { name: "Xoá chương 4" }).tap();
  await checkScreen(page, "series-delete-confirm");
  await chapters.getByRole("button", { name: "Xoá chương", exact: true }).tap();
  await expect(chapters.getByRole("link", { name: "Mở chương 4" })).toHaveCount(0);

  await page.getByRole("button", { name: "Danh sách" }).tap();
  await checkScreen(page, "series-list");
  await page.getByRole("button", { name: "Lưới" }).tap();

  // Cài đặt dịch (sửa series): sửa tên, thêm một quy tắc xưng hô.
  await page.getByRole("link", { name: "Cài đặt dịch" }).tap();
  const settings = page.getByRole("dialog", { name: "Cài đặt dịch" });
  await checkScreen(page, "series-settings");
  await settings.getByRole("button", { name: "Hướng dẫn cho AI" }).tap();
  await settings.getByRole("button", { name: "+ Thêm quy tắc" }).tap();
  await settings.getByLabel("Người nói").fill("Hero");
  await settings.getByLabel("Người nghe").fill("Sư phụ");
  await settings.getByLabel("Xưng / gọi").fill("con / thầy");
  await checkScreen(page, "series-settings-ai");
  await settings.getByLabel("Tên series").fill("Series điện thoại 2");
  await settings.getByRole("button", { name: "Đóng" }).tap();
  await expect(page.getByRole("heading", { name: "Series điện thoại 2" })).toBeVisible();

  // Glossary: thêm, mở sửa tại chỗ, xoá.
  await page.getByRole("link", { name: /^Glossary/ }).tap();
  const glossary = page.getByRole("dialog", { name: "Glossary của series" });
  await glossary.getByLabel("Từ gốc mới").fill("검");
  await glossary.getByLabel("Bản dịch mới").fill("kiếm");
  await glossary.getByRole("button", { name: "Thêm", exact: true }).tap();
  await expect(glossary.getByRole("table")).toContainText("kiếm");
  await checkScreen(page, "series-glossary");
  await glossary.getByRole("button", { name: "Sửa", exact: true }).tap();
  await expect(glossary.getByRole("table").getByLabel("Bản dịch", { exact: true })).toHaveValue("kiếm");
  await checkScreen(page, "series-glossary-edit");
  await glossary.getByRole("button", { name: "Huỷ", exact: true }).tap();
  await glossary.getByRole("button", { name: "Xoá", exact: true }).tap();
  await expect(glossary.getByText(/^Chưa có từ nào/)).toBeVisible();
  await glossary.getByRole("button", { name: "Đóng" }).tap();

  // Home: file không dùng được → dòng "Vừa thả" (chọn series, số chương, báo lỗi file) thay vì tạo chương ngay.
  await page.getByRole("link", { name: "MTL" }).tap();
  await pickFiles(page, "Tạo chương mới", [{ name: "trang.gif", mimeType: "image/gif", buffer: PNG_1PX }]);
  const after = page.getByRole("form", { name: "Sau khi thả file" });
  await expect(after).toBeVisible();
  await checkScreen(page, "home-after-pick");
  await after.getByRole("button", { name: "Bỏ" }).tap();
  await expect(after).toHaveCount(0);

  const card = page.locator(`.card[data-series="${seriesId}"]`);
  await page.getByRole("button", { name: "Danh sách" }).tap();
  await checkScreen(page, "home-list");
  await page.getByRole("button", { name: "Lưới" }).tap();
  await page.getByLabel("Tài khoản", { exact: true }).tap();
  await expect(page.getByRole("link", { name: "Cài đặt", exact: true })).toBeInViewport();
  await checkScreen(page, "home-account-menu");
  await page.getByLabel("Tài khoản", { exact: true }).tap();

  await card.getByRole("link", { name: "Sửa series Series điện thoại 2" }).tap();
  await expect(page.getByRole("dialog", { name: "Cài đặt dịch" })).toBeVisible();
  await page.getByRole("dialog", { name: "Cài đặt dịch" }).getByRole("button", { name: "Đóng" }).tap();
  await page.getByRole("link", { name: "Về trang chủ" }).tap();
  await card.getByRole("button", { name: "Xoá series Series điện thoại 2" }).tap();
  await checkScreen(page, "home-delete-confirm");
  await card.getByRole("button", { name: "Xoá series", exact: true }).tap();
  await expect(card).toHaveCount(0);
});

test("settings: fonts, pipeline, providers and users (admin), by touch", async ({ page }) => {
  await login(page);
  await page.getByLabel("Tài khoản", { exact: true }).tap();
  await page.getByRole("link", { name: "Cài đặt", exact: true }).tap();
  await expect(page.getByRole("heading", { name: "Thêm font" })).toBeVisible();

  // Font: tải file bằng nút (hộp chọn tệp), bảng font đã thêm thành thẻ, nút Xoá thấy được không cần cuộn ngang.
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Tải file .ttf/.otf…" }).tap();
  await (await chooser).setFiles(FONT);
  await expect(page.getByRole("status")).toContainText("Đã thêm 1 font");
  const fonts = page.getByRole("table", { name: "Danh sách font" });
  const del = fonts.getByRole("button", { name: /^Xoá font Itim/ });
  await expect(del).toBeInViewport();
  await checkScreen(page, "settings-fonts");
  await del.tap();
  await expect(fonts).toHaveCount(0);

  const nav = page.getByRole("navigation", { name: "Mục cài đặt" });
  await nav.getByRole("link", { name: "Pipeline" }).tap();
  await expect(page.getByRole("form", { name: "Cài đặt pipeline" })).toBeVisible();
  await checkScreen(page, "settings-pipeline");

  // Nhà cung cấp: form thêm có sẵn hàng model + giá (lưới nhiều cột thành hai dòng).
  await nav.getByRole("link", { name: "Nhà cung cấp" }).tap();
  await page.getByRole("button", { name: "Thêm nhà cung cấp" }).tap();
  const form = page.getByRole("form", { name: "Thêm nhà cung cấp" });
  await form.getByRole("radio", { name: "OpenAI", exact: true }).check();
  await form.getByText("Tuỳ chỉnh tên, model và giá").tap();
  await expect(form.getByLabel("Model 1: id")).toBeVisible();
  await checkScreen(page, "settings-providers-add");
  await form.getByRole("button", { name: "Huỷ" }).tap();

  // Người dùng: bảng thành thẻ, nút Khoá thấy được không cần cuộn ngang.
  await nav.getByRole("link", { name: "Người dùng" }).tap();
  await expect(page.getByRole("button", { name: "Khoá plain-e2e@example.com" })).toBeInViewport();
  await checkScreen(page, "settings-users");
});

test("an empty library shows the large pick area with a single file button", async ({ page }) => {
  // DB e2e luôn có series seed: giả danh sách rỗng ở tầng mạng để thấy vùng chọn lớn của người mới.
  await page.route("**/api/series", (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: { series: [] } }) : route.continue(),
  );
  await page.goto("/");
  const zone = page.getByRole("region", { name: "Tạo chương mới" });
  await expect(zone.getByText("Tạo chương mới từ ảnh hoặc ZIP")).toBeVisible();
  await expect(zone.locator("label.file-pick").filter({ visible: true })).toHaveText(["Chọn file…"]);
  await checkScreen(page, "home-empty");
});

test("the update dialog fits the phone screen", async ({ page }) => {
  const status: UpdateStatus = {
    current: "0.3.0",
    check: "ok",
    latest: { version: "0.4.0", name: "v0.4.0", url: "https://example.com/releases/v0.4.0", source: "github" },
    update_available: true,
    pinned_tag: null,
    updater: { ready: false, reason: "unavailable", project: null, run: null },
  };
  await login(page);
  await page.route("**/api/config", (route) => route.fulfill({ json: { local_mode: true, version: "0.3.0" } }));
  await page.route("**/api/admin/update", (route) => route.fulfill({ json: status }));
  await page.goto("/");
  await page.getByLabel("Tài khoản · có bản mới v0.4.0").tap();
  await page.getByRole("button", { name: "Cách cập nhật" }).tap();
  const dialog = page.getByRole("dialog", { name: "Cách cập nhật" });
  await expect(dialog.getByTestId("manual-commands")).toBeVisible();
  await checkScreen(page, "update-manual");
});

test.describe("English", () => {
  test.use({ locale: "en-US" });

  test("home and the settings sections fit the phone screen with the longer English labels", async ({ page }) => {
    await login(page);
    await expect(page.getByRole("region", { name: "New chapter" }).getByText("Create chapters from")).toBeVisible();
    await checkScreen(page, "en-home");
    for (const section of ["fonts", "pipeline", "providers", "users"]) {
      await page.goto(`/settings?section=${section}`);
      await expect(page.getByRole("navigation", { name: "Settings sections" })).toBeVisible();
      await checkScreen(page, `en-settings-${section}`);
    }
  });
});
