/**
 * Luồng chính: thả ZIP 10 trang ở home → mở thẳng màn chương (series + số chương từ tên ZIP) trong khi ảnh
 * còn đang upload; cột thumbnail hiện 10 ảnh gốc ngay, bấm ảnh → xem lớn → upload xong xoá 1 ảnh qua menu chuột phải
 * (hoàn tác được), xoá lại bằng nút góc thumbnail → cụm Chạy, Bước bỏ tick Dịch = "Chỉ xoá chữ + OCR" → worker giả → dừng ở
 * "Chờ dịch" → Ctrl/Shift-click chọn 3 trang → "Dịch 3 trang" chỉ dịch 3 trang đó → "Dịch 6 trang" dịch nốt → 9 trang "Xong".
 * Thêm: drawer
 * Hoạt động ở home khi đang upload; màn series (3 ảnh lẻ = 1 chương nháp số kế tiếp) + đổi số chương / series trên thanh trên +
 * glossary thêm từ trong modal; ảnh credit "Luôn bỏ ở series này" tự bỏ ở chương sau; file lỗi → dòng xác nhận cũ báo lỗi. Test đầu đăng nhập bằng form `/login` (các spec khác
 * dùng dev auto-login).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Route, test } from "@playwright/test";
import { zipSync } from "fflate";
import { WEB_URL } from "./env.ts";
import { PNG_1PX, runFakeWorker } from "./fake-worker.ts";
import { grayPng } from "./gray-png.ts";
import { apiCreateSeries, login, loginWithForm, pageThumbs, state } from "./helpers.ts";

const s = state.seriesId;

test("drop a 10-page ZIP on home, open the chapter while uploading, prepare it, translate 3 pages then the rest", async ({
  page,
}) => {
  const names = ["10.png", "2.png", "1.png", "9.png", "3.png", "8.png", "4.png", "7.png", "5.png", "6.png"];
  const zip = zipSync(
    Object.fromEntries([
      ...names.map((n) => [`chuong-1/${n}`, new Uint8Array(PNG_1PX)]),
      ["__MACOSX/chuong-1/._1.png", new Uint8Array([0])],
    ]),
  );

  // Giữ mọi POST lên storage (link `/files/…` ký) tới khi đã ở màn chương → chứng minh điều hướng xảy ra trước khi upload xong.
  const held: Route[] = [];
  let hold = true;
  await page.route(
    (url) => url.pathname.startsWith("/files/"),
    (route) => {
      if (hold && route.request().method() === "POST") held.push(route);
      else void route.continue();
    },
  );

  await loginWithForm(page);
  // Series riêng, tên nằm trong tên ZIP: tên ZIP không khớp series nào thì home chọn series của chương mới nhất, tức là
  // tuỳ spec nào vừa chạy trước.
  const title = "Series thả ZIP e2e";
  const seriesId = await apiCreateSeries(page, title);
  await login(page);
  await page
    .getByRole("region", { name: "Tạo chương mới" })
    .locator('input[type="file"]:not([webkitdirectory])')
    .setInputFiles({
      name: "series-tha-zip-e2e_chuong-501.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(zip),
    });

  // Không có dòng xác nhận: series và số chương lấy từ tên ZIP.
  await expect(page).toHaveURL(new RegExp(`/s/${seriesId}/c/[0-9a-f-]{36}$`), { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /^Chương 501/ })).toBeVisible();
  await expect(page.getByRole("status", { name: "Tiến độ tải ảnh" })).toContainText("Đang tải ảnh");
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeDisabled();
  await expect.poll(() => held.length).toBeGreaterThan(0);
  // Chưa file nào lên storage nhưng rail đã hiện từng ảnh gốc từ file local, đúng thứ tự tên tự nhiên.
  const sources = page.getByRole("complementary", { name: "Danh sách ảnh gốc" });
  await expect(sources.locator("img")).toHaveCount(10);
  await expect(sources.locator("img").first()).toHaveAttribute("src", /^blob:/);
  // "Đang tải" không còn là chữ dưới thumbnail: cờ ở góc có tên truy cập + tooltip.
  await expect(sources.getByRole("img", { name: "Đang tải" }).first()).toBeVisible();
  await expect(sources.getByRole("img", { name: "Đang tải" }).first()).toHaveAttribute("title", "Đang tải");
  // Canvas hiện ảnh đầu; bấm Ảnh 3 trên rail → xem ảnh 3, ← về ảnh 2.
  await expect(page.getByRole("img", { name: "Ảnh gốc 1" })).toBeVisible();
  await sources.getByRole("button", { name: /^Ảnh 3/ }).click();
  await expect(page.getByRole("img", { name: "Ảnh gốc 3" })).toBeVisible();
  await expect(page.getByText("Ảnh 3/10")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("img", { name: "Ảnh gốc 2" })).toBeVisible();

  // Rời về home khi còn đang tải: drawer Hoạt động liệt kê chương đang upload kèm tiến độ → quay lại chương.
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("link", { name: "MTL" }).click();
  await page.getByRole("button", { name: /^Hoạt động/ }).click();
  const activity = page.getByRole("dialog", { name: "Hoạt động" });
  const item = activity.locator(".drawer-item", { hasText: "Chương 501" });
  await expect(item).toContainText(/Đang tải \d+\/10 ảnh/);
  await expect(item.getByRole("progressbar")).toBeVisible();
  await item.getByRole("link", { name: /Chương 501/ }).click();
  await expect(page.getByRole("heading", { name: /^Chương 501/ })).toBeVisible();

  hold = false;
  for (const r of held.splice(0)) await r.continue();

  // Upload xong → "Chỉ xoá chữ + OCR" (cụm Chạy, bỏ tick Dịch) → dừng ở "Chờ dịch" để soát trước.
  const step1 = page.getByRole("button", { name: "Dịch chương", exact: true });
  await expect(step1).toBeEnabled({ timeout: 30_000 });
  // Đổi thứ tự (nhận diện ảnh qua URL ký sau khi tải lại, vì ảnh local là blob): "Xuống 1" trên ảnh 2 → thành ảnh 3 và
  // vẫn giữ sau khi tải lại; Alt+↑ trên thumbnail đang focus đưa về chỗ cũ.
  await page.reload();
  await expect(sources.locator("img")).toHaveCount(10);
  await expect(step1).toBeEnabled({ timeout: 30_000 });
  const fileOf = async (n: number) =>
    new URL((await sources.locator("img").nth(n).getAttribute("src")) ?? "", WEB_URL).pathname;
  const second = await fileOf(1);
  await sources.getByRole("button", { name: /^Ảnh 2/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Xuống 1" }).click();
  await expect.poll(() => fileOf(2)).toBe(second);
  await expect(page.getByRole("status").filter({ hasText: "Đã đổi thứ tự" })).toBeVisible();
  await page.reload();
  await expect(sources.locator("img")).toHaveCount(10);
  await expect.poll(() => fileOf(2)).toBe(second);
  await sources.getByRole("button", { name: /^Ảnh 3/ }).focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect.poll(() => fileOf(1)).toBe(second);
  await expect(sources.getByRole("button", { name: /^Ảnh 2/ })).toBeFocused();
  await expect(step1).toBeEnabled();
  // Kéo-thả: ảnh 1 thả vào nửa dưới ảnh 3 → nằm sau ảnh 3 (vị trí 3); Hoàn tác trả về đầu.
  const first = await fileOf(0);
  const items = sources.locator(".cw-thumb-item");
  await items.nth(0).dragTo(items.nth(2), { targetPosition: { x: 20, y: 62 } });
  await expect.poll(() => fileOf(2)).toBe(first);
  await page.getByRole("status").filter({ hasText: "Đã đổi thứ tự" }).getByRole("button", { name: "Hoàn tác" }).click();
  await expect.poll(() => fileOf(0)).toBe(first);
  // Xoá ảnh 2 (chuột phải thumbnail) → mờ + "Đã xoá", đếm đã bỏ; Hoàn tác khôi phục; xoá lại bằng nút góc thumbnail
  // để lúc cắt trang bỏ qua nó.
  const thumb2 = sources.getByRole("button", { name: /^Ảnh 2/ });
  await thumb2.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Xoá ảnh 2" }).click();
  await expect(sources).toContainText("đã bỏ 1");
  await expect(thumb2).toHaveAccessibleName("Ảnh 2 · Đã xoá");
  await expect(thumb2).toHaveAttribute("title", /^Đã xoá/);
  await page.getByRole("status").filter({ hasText: "Đã xoá ảnh 2" }).getByRole("button", { name: "Hoàn tác" }).click();
  await expect(thumb2).toHaveAccessibleName("Ảnh 2");
  await expect(sources).not.toContainText("đã bỏ");
  await thumb2.click();
  await sources.getByRole("button", { name: "Xoá ảnh 2", exact: true }).click();
  await expect(thumb2).toHaveAccessibleName("Ảnh 2 · Đã xoá");
  await expect(sources.getByRole("button", { name: "Khôi phục ảnh 2", exact: true })).toBeVisible();
  // Cụm Chạy → Bước → bỏ tick Dịch → nút Chạy thành "Chỉ xoá chữ + OCR".
  await page.getByRole("button", { name: "Tuỳ chọn chạy" }).click();
  const runPop = page.getByRole("dialog", { name: "Tuỳ chọn chạy" });
  await runPop.getByRole("button", { name: /^Bước/ }).click();
  await runPop.getByRole("checkbox").uncheck();
  await expect(runPop).toContainText("Chạy = Chỉ xoá chữ + OCR");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(runPop).toBeHidden();
  await page.getByRole("button", { name: "Chỉ xoá chữ + OCR", exact: true }).click();

  let ready = false;
  const worker = runFakeWorker(state.token, () => ready, 60_000);
  const chip = page.getByRole("status", { name: "Trạng thái chương" });
  const rail = pageThumbs(page);
  await expect(chip).toHaveText("Chờ dịch", { timeout: 30_000 });
  await expect(rail.getByRole("button", { name: /· Chờ dịch$/ })).toHaveCount(9);
  // Chọn trang 2 (Ctrl/⌘), Shift-click trang 4 → trang 2–4 → "Dịch 3 trang" chỉ dịch 3 trang đó.
  const thumb = (n: number) => rail.getByRole("button", { name: new RegExp(`^Trang ${n} ·`) });
  await thumb(2).click({ modifiers: ["ControlOrMeta"] });
  await thumb(4).click({ modifiers: ["Shift"] });
  await expect(rail.getByRole("button", { name: /· đã chọn$/ })).toHaveCount(3);
  await rail.getByRole("button", { name: "Dịch 3 trang" }).click();
  await expect(rail.getByRole("button", { name: /· Xong$/ })).toHaveCount(3, { timeout: 30_000 });
  for (const n of [2, 3, 4]) await expect(thumb(n)).toHaveAccessibleName(`Trang ${n} · Xong`);
  await expect(rail.getByRole("button", { name: /· Chờ dịch$/ })).toHaveCount(6);
  await expect(chip).toHaveText("Chờ dịch");
  // Chạy tiếp ở chương chờ dịch: dịch nốt 6 trang còn chờ.
  await page.locator("header.cw-top").getByRole("button", { name: "Dịch 6 trang", exact: true }).click();
  await expect(chip).toHaveText(/^Chờ duyệt/, { timeout: 30_000 });
  ready = true;
  await worker;
  await expect(rail.getByRole("button", { name: /· Xong$/ })).toHaveCount(9);
  // Thumbnail là ảnh sạch, link `/files/…` ký HMAC do API phục vụ.
  await expect(rail.locator("img").first()).toHaveAttribute("src", /^\/files\/.*\/clean\//);

  // Màn series: hàng chương vừa dịch báo "Chờ sửa"; bấm hàng mở lại màn chương (không còn icon Sửa riêng).
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByRole("link", { name: "Mở chương 501", exact: true })).toContainText("Chờ sửa");
  await expect(page.getByRole("link", { name: "Sửa chương 501" })).toHaveCount(0);
  await page.getByRole("link", { name: "Mở chương 501", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Chương 501/ })).toBeVisible();
});

test("series page: 3 loose images = 1 draft chapter waiting for Dịch chương; fix its number/series in the header", async ({
  page,
}) => {
  await login(page);
  // Series riêng đã có chương 501 (để thử số trùng); series thứ 2 để chuyển chương sang (phải của cùng người dùng).
  const sid = await apiCreateSeries(page, "Series ảnh lẻ e2e");
  const taken = await page.request.post(`/api/chapters`, {
    headers: { origin: WEB_URL },
    data: {
      series_id: sid,
      number: "501",
      files: [{ name: "1.png", content_type: "image/png", bytes: PNG_1PX.length }],
    },
  });
  expect(taken.status()).toBe(201);
  const otherId = await apiCreateSeries(page, "Series phụ e2e");

  await page.goto(`/s/${sid}`);
  const zone = page.getByRole("region", { name: "Thêm chương tiếp theo" });
  const next = Number((await zone.getByText(/^Thả Ch\.\d+/).textContent())?.match(/\d+/)?.[0]);
  expect(next).toBeGreaterThan(0);
  await zone
    .locator('input[type="file"]:not([webkitdirectory])')
    .setInputFiles(["p1.png", "p2.png", "p3.png"].map((name) => ({ name, mimeType: "image/png", buffer: PNG_1PX })));
  // Ảnh lẻ 1 chương, số kế tiếp (tên ảnh là số trang) → mở thẳng màn chương; tải xong vẫn nháp, chờ "Dịch chương".
  await expect(page).toHaveURL(new RegExp(`/s/${sid}/c/[0-9a-f-]{36}$`), { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: new RegExp(`^Chương ${next}$`) })).toBeVisible();
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByRole("status", { name: "Trạng thái chương" })).toHaveText("Nháp");

  // Số trùng chương có sẵn → báo lỗi, không đổi; số mới + series khác → URL theo series mới.
  const title = page.getByRole("button", { name: `Chương ${next}`, exact: true });
  await title.click();
  const pop = page.getByRole("dialog", { name: "Đổi series / số chương" });
  await pop.getByLabel("Chương số").fill("501");
  await pop.getByRole("button", { name: "Lưu" }).click();
  await expect(pop.getByText("series đã có chương 501")).toBeVisible();
  await pop.getByLabel("Chương số").fill(String(next + 1000));
  await pop.getByLabel("Series").selectOption({ label: "Series phụ e2e" });
  await pop.getByRole("button", { name: "Lưu" }).click();
  await expect(pop).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/s/${otherId}/c/[0-9a-f-]{36}`));
  await expect(page.getByRole("heading", { name: new RegExp(`^Chương ${next + 1000}$`) })).toBeVisible();
  await expect(page.locator(".cw-back")).toHaveText("Series phụ e2e");

  await page.goto(`/s/${sid}`);
  await page.getByRole("link", { name: /^Glossary/ }).click();
  const glossary = page.getByRole("dialog", { name: "Glossary của series" });
  await glossary.getByLabel("Từ gốc mới").fill("김준");
  await glossary.getByLabel("Bản dịch mới").fill("Kim Jun");
  await glossary.getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(glossary.getByRole("cell", { name: "Kim Jun" })).toBeVisible();
});

test("a credit deleted with “Luôn bỏ ở series này” is skipped in the next chapter and can be restored", async ({
  page,
}) => {
  await login(page);
  const sid = await apiCreateSeries(page, "Series credit e2e");
  // 2 trang truyện sáng dần sang phải (khổ 80×120) + credit ô bàn cờ, khổ rộng hơn (100×120).
  const files = [
    { name: "p1.png", mimeType: "image/png", buffer: grayPng(80, 120, (x) => x * 3) },
    { name: "p2.png", mimeType: "image/png", buffer: grayPng(80, 120, (x, y) => x * 2 + y) },
    {
      name: "p3.png",
      mimeType: "image/png",
      buffer: grayPng(100, 120, (x, y) => ((Math.floor(x / 11) + Math.floor(y / 15)) % 2) * 220),
    },
  ];
  const dropChapter = async () => {
    await page.goto(`/s/${sid}`);
    await page
      .getByRole("region", { name: "Thêm chương tiếp theo" })
      .locator('input[type="file"]:not([webkitdirectory])')
      .setInputFiles(files);
    await expect(page).toHaveURL(new RegExp(`/s/${sid}/c/[0-9a-f-]{36}$`), { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
    return page.getByRole("complementary", { name: "Danh sách ảnh gốc" });
  };

  let sources = await dropChapter();
  const last = sources.locator(".cw-thumb-item").nth(2);
  // Ảnh cuối lệch khổ → chỉ gợi ý, không tự bỏ.
  await expect(last.getByRole("img", { name: "Có thể là credit" })).toBeVisible();
  await expect(sources.getByRole("button", { name: /^Ảnh 3/ })).toHaveAccessibleName("Ảnh 3 · Có thể là credit");
  await sources.getByRole("button", { name: /^Ảnh 3/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Xoá ảnh 3" }).click();
  await page.getByRole("button", { name: "Luôn bỏ ở series này" }).click();
  await expect(page.getByText("Đã học 1 ảnh")).toBeVisible();

  sources = await dropChapter();
  await expect(sources.getByRole("button", { name: /^Ảnh 3/ })).toHaveAccessibleName("Ảnh 3 · Credit · tự bỏ");
  await expect(sources).toContainText("đã bỏ 1");
  await expect(sources.getByRole("button", { name: /^Ảnh 1/ })).not.toHaveAccessibleName(/Credit/);
  await sources.getByRole("button", { name: /^Ảnh 3/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Khôi phục ảnh 3" }).click();
  await expect(sources.getByRole("button", { name: /^Ảnh 3/ })).not.toHaveAccessibleName(/Credit · tự bỏ|Đã xoá/);
  await expect(sources).not.toContainText("đã bỏ");

  // Cài đặt series: ảnh đã học, xoá khỏi danh sách.
  await page.goto(`/s/${sid}?tab=settings`);
  await page.getByRole("dialog", { name: "Cài đặt dịch" }).getByText("Ảnh tự bỏ", { exact: true }).click();
  const learned = page.getByRole("group", { name: "Ảnh tự bỏ" });
  await expect(learned.getByRole("img", { name: "Ảnh tự bỏ 1" })).toBeVisible();
  await learned.getByRole("button", { name: "Xoá ảnh tự bỏ 1" }).click();
  await expect(learned.getByText("Chưa có ảnh nào.")).toBeVisible();
});

test("files the app cannot take as-is fall back to the confirm row with the problem", async ({ page }) => {
  await login(page);
  await page
    .getByRole("region", { name: "Tạo chương mới" })
    .locator('input[type="file"]:not([webkitdirectory])')
    .setInputFiles({ name: "bia.gif", mimeType: "image/gif", buffer: PNG_1PX });
  const confirm = page.getByRole("form", { name: "Sau khi thả file" });
  await expect(confirm.getByText("1 file không hợp lệ — bỏ chúng trước khi upload.")).toBeVisible();
  await expect(confirm.getByRole("button", { name: "Tạo và mở chương" })).toBeDisabled();

  // "+ Series mới…" mở modal tạo series; tạo xong dòng chọn sẵn series mới, con trỏ sang ô số chương.
  const pick = confirm.getByLabel("Series", { exact: true });
  await pick.selectOption({ label: "+ Series mới…" });
  const dialog = page.getByRole("dialog", { name: "Tạo series mới" });
  await dialog.getByLabel("Tên series").fill("Series từ dòng thả e2e");
  await dialog.getByLabel("Dịch từ").selectOption("ja");
  await dialog.getByRole("button", { name: "Tạo series" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(pick.locator("option:checked")).toHaveText("Series từ dòng thả e2e");
  await expect(confirm.getByLabel("Chương số")).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
  const { series } = await (await page.request.get("/api/series")).json();
  const made = series.find((x: { title: string }) => x.title === "Series từ dòng thả e2e");
  expect(made.source_lang).toBe("ja");
  // Dọn: series dư làm đổi series tự đoán ở các test thả file sau.
  expect((await page.request.delete(`/api/series/${made.id}`)).status()).toBe(204);
});

test("shell activity button shows only while an upload has failed, and its drawer retries the upload to completion", async ({
  page,
}) => {
  await login(page);
  await page.goto(`/s/${s}`);
  await expect(page.getByRole("region", { name: "Thêm chương tiếp theo" })).toBeVisible();
  // Chưa có upload nào trong tab → không có nút Hoạt động trên shell.
  await expect(page.getByRole("button", { name: /^Hoạt động/ })).toHaveCount(0);

  // Chặn POST lên storage (link `/files/…` ký): trả 500 tới khi mở lại route. Mỗi file thử tối đa 3 lần → upload thất bại thật.
  let storageOpen = false;
  let rejected = 0;
  await page.route(
    (url) => url.pathname.startsWith("/files/"),
    (route) => {
      if (route.request().method() !== "POST" || storageOpen) {
        void route.continue();
        return;
      }
      rejected++;
      void route.fulfill({ status: 500, body: "storage down" });
    },
  );

  await page
    .getByRole("region", { name: "Thêm chương tiếp theo" })
    .locator('input[type="file"]:not([webkitdirectory])')
    .setInputFiles(["p1.png", "p2.png"].map((name) => ({ name, mimeType: "image/png", buffer: PNG_1PX })));
  await expect(page).toHaveURL(new RegExp(`/s/${s}/c/[0-9a-f-]{36}$`), { timeout: 30_000 });
  const chapterId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await expect.poll(() => rejected, { timeout: 30_000 }).toBeGreaterThanOrEqual(6);

  // Về màn series (shell): upload lỗi → nút Hoạt động hiện dù không còn file nào đang chạy.
  await page.getByRole("link", { name: "Series e2e" }).click();
  await expect(page).toHaveURL(new RegExp(`/s/${s}$`));
  const shellActivity = page.getByRole("button", { name: /^Hoạt động/ });
  await expect(shellActivity).toBeVisible({ timeout: 30_000 });
  await shellActivity.click();

  const activity = page.getByRole("dialog", { name: "Hoạt động" });
  const item = activity.locator(`.drawer-item[data-chapter="${chapterId}"]`);
  await expect(item).toContainText("Lỗi 2 ảnh · đã tải 0/2");
  const retry = item.getByRole("button", { name: "Thử lại", exact: true });
  await expect(retry).toBeVisible();

  // Mở lại route rồi bấm Thử lại: upload hoàn tất → phase "đã tải xong", nút Thử lại biến mất.
  storageOpen = true;
  await retry.click();
  await expect(item).toContainText("Đã tải xong 2 ảnh", { timeout: 30_000 });
  await expect(retry).toHaveCount(0);

  // Đóng drawer: không còn lỗi hay việc đang chạy → nút Hoạt động ẩn lại.
  await activity.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(activity).toBeHidden();
  await expect(shellActivity).toHaveCount(0);
});

test("series page: several ZIPs picked at once, or a parent folder of chapter folders, make one draft chapter each", async ({
  page,
}, testInfo) => {
  await login(page);
  await page.goto(`/s/${s}`);
  const zone = page.getByRole("region", { name: "Thêm chương tiếp theo" });
  const chapterZip = (pages: number) =>
    Buffer.from(zipSync(Object.fromEntries(Array.from({ length: pages }, (_, i) => [`${i + 1}.png`, PNG_1PX]))));

  // Đặt tên chap-802 trước chap-801: thứ tự chương theo tên tự nhiên, không theo thứ tự chọn.
  await zone.locator('input[type="file"]:not([webkitdirectory])').setInputFiles([
    { name: "chap-802.zip", mimeType: "application/zip", buffer: chapterZip(1) },
    { name: "chap-801.zip", mimeType: "application/zip", buffer: chapterZip(2) },
  ]);
  // Mở chương đầu (801); chuyển trang trong app (không reload) để upload nền của 802 không bị cắt.
  await expect(page.getByRole("heading", { name: /^Chương 801$/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
  await page.locator(".cw-back").click();
  await expect(page.getByRole("link", { name: "Mở chương 801", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở chương 802", exact: true })).toBeVisible();

  // Folder cha chứa 2 folder chương (hộp chọn folder chỉ chọn được 1 folder) → 2 chương, số từ tên folder.
  const root = testInfo.outputPath("bo-chuong");
  for (const [dir, pages] of [
    ["chap-803", 2],
    ["chap-804", 1],
  ] as const) {
    mkdirSync(join(root, dir), { recursive: true });
    for (let i = 1; i <= pages; i++) writeFileSync(join(root, dir, `${i}.png`), PNG_1PX);
  }
  writeFileSync(join(root, "chap-804", "ghi-chu.txt"), "bỏ qua");
  await zone.locator("input[webkitdirectory]").setInputFiles(root);
  await expect(page.getByRole("heading", { name: /^Chương 803$/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
  await page.locator(".cw-back").click();
  await expect(page.getByRole("link", { name: "Mở chương 803", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Mở chương 804", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Chương 804$/ })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Danh sách ảnh gốc" }).locator("img")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
});
