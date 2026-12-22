/**
 * Luồng chính trọn vẹn: thả 1 strip ở home → màn chương mở ngay (trước khi upload xong, không qua dòng xác nhận)
 * → upload xong không tự chạy → 1 click "Dịch chương" (worker giả cắt 3 trang → xoá chữ + OCR → dịch, nối một mạch)
 * → 3 trang "Xong" → sửa bản dịch trang 2 trong bảng → lưu lên server → nút chính "Xuất" → drawer Xuất không cảnh báo
 * → bấm "Tải chương" rồi đóng drawer khi lượt xuất còn chờ → xong có thông báo "Tải xuống" → link tải 302. Không lỗi
 * JS nào trong cả luồng.
 */
import { expect, type Route, test } from "@playwright/test";
import { PNG_1PX, runFakeWorker } from "./fake-worker.ts";
import { expectIngesting, login, openPanel, pageThumbs, state } from "./helpers.ts";

type ProgressBody = { pages: { id: string; ord: number; status: string }[] };
type ExportsBody = { exports: { status: string; download_url: string | null }[] };

test("drop a strip on home → translate → edit → export", async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  // Giữ POST lên storage (link `/files/…` ký, cùng origin với web) tới khi đã ở màn chương → URL màn chương có trước khi upload xong.
  const held: Route[] = [];
  let hold = true;
  await page.route(
    (url) => url.pathname.startsWith("/files/"),
    (route) => {
      if (hold && route.request().method() === "POST") held.push(route);
      else void route.continue();
    },
  );

  await login(page);
  await page
    .getByRole("region", { name: "Tạo chương mới" })
    .locator('input[type="file"]:not([webkitdirectory])')
    .setInputFiles({ name: "Series e2e chapter 7001.png", mimeType: "image/png", buffer: PNG_1PX });

  // Series + số chương đoán từ tên file → tạo chương ngay, không hỏi.
  await expect(page).toHaveURL(/\/s\/.+\/c\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  expect(page.url()).toContain(`/s/${state.seriesId}/`);
  const chapterId = page.url().split("/").pop() ?? "";
  await expect(page.getByRole("heading", { name: /^Chương 7001/ })).toBeVisible();
  await expect.poll(() => held.length).toBeGreaterThan(0);
  const translate = page.getByRole("button", { name: "Dịch chương", exact: true });
  await expect(translate).toBeDisabled();
  await expect(translate).toHaveAttribute("title", /^Chờ tải xong ảnh/);
  hold = false;
  for (const r of held.splice(0)) await r.continue();

  // Upload xong không tự chạy: chương vẫn nháp tới khi bấm "Dịch chương". Thành công không thêm banner.
  const chip = page.getByRole("status", { name: "Trạng thái chương" });
  await expect(translate).toBeEnabled({ timeout: 30_000 });
  await expect(chip).toHaveText("Nháp");
  await translate.click();
  // Chưa có worker nào chạy: chương đã vào hàng, chip nói đang chờ chứ không nói đang cắt trang.
  await expect(chip).toHaveText("Đang chờ lượt", { timeout: 30_000 });
  await expectIngesting(page, chapterId);
  // Đang chạy: nút chính là Huỷ, chưa có gì để xuất.
  await expect(page.getByRole("button", { name: "Huỷ", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Xuất", exact: true })).toHaveCount(0);
  await expect(page.getByText(/Bắt đầu dịch|Đang dịch \d+ ảnh/)).toHaveCount(0);

  let ready = false;
  // Không xuất ở worker này: lượt xuất chờ trong hàng tới khi drawer Xuất đã đóng.
  const worker = runFakeWorker(state.token, () => ready, 60_000, {
    pagesPerSource: 3,
    capabilities: ["chapter.ingest", "page.prepare", "chapter.translate"],
  });
  const rail = pageThumbs(page);
  // 1 click chạy tới hết: không dừng ở "Chờ dịch", không cần bấm thêm.
  await expect(rail.getByRole("button", { name: /· Xong$/ })).toHaveCount(3, { timeout: 30_000 });
  const primary = page.getByRole("button", { name: "Xuất", exact: true });
  await expect(primary).toBeEnabled({ timeout: 15_000 });
  await expect(chip).toHaveText(/^Chờ duyệt/);
  await expect(page.getByRole("status", { name: "Khoá chương" })).toContainText("Bạn đang giữ khoá chương");
  // Trạng thái bình thường không chiếm dải riêng dưới thanh trên.
  await expect(page.getByRole("alert", { name: "Cảnh báo chương" })).toHaveCount(0);

  // Sửa bản dịch trang 2 trong bảng văn bản → "Đã lưu" → API khớp.
  const progress = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as ProgressBody;
  const p2 = progress.pages.find((p) => p.ord === 1)?.id ?? "";
  await openPanel(page, "table");
  const cell = page.getByLabel("Bản dịch trang 2 vùng 1", { exact: true });
  await cell.click();
  await expect(cell).not.toHaveAttribute("readonly");
  await cell.fill("Chào cậu");
  // Đã lưu không hiện chữ trên thanh trên, chỉ vùng trạng thái (trình đọc màn hình) nói.
  await expect(page.getByRole("status", { name: "Khoá chương" })).toContainText("Đã lưu", { timeout: 10_000 });
  await expect
    .poll(async () => {
      const r = (await (await page.request.get(`/api/pages/${p2}`)).json()) as {
        state: { regions: { translation: string }[] };
      };
      return r.state.regions[0]?.translation;
    })
    .toBe("Chào cậu");

  // Xuất: drawer không cảnh báo → 1 nút "Tải chương" → đóng drawer khi lượt còn chờ → worker giả xuất → thông báo
  // "Đã xuất xong" kèm nút "Tải xuống"; link tải 302.
  ready = true;
  await worker;
  await primary.click();
  const dlg = page.getByRole("dialog", { name: "Xuất chương" });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByRole("region", { name: "Trước khi xuất" })).toHaveCount(0);
  await dlg.getByRole("button", { name: "Tải chương (.zip)", exact: true }).click();
  await expect(dlg.getByText(/Đang chờ|Đang xuất/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  let exported = false;
  const exporter = runFakeWorker(state.token, () => exported, 60_000, { capabilities: ["chapter.export"] });
  const toast = page.getByRole("status").filter({ hasText: "Đã xuất xong" });
  await expect(toast.getByRole("button", { name: "Tải xuống" })).toBeVisible({ timeout: 60_000 });
  exported = true;
  await exporter;
  const list = (await (await page.request.get(`/api/chapters/${chapterId}/exports`)).json()) as ExportsBody;
  const url = list.exports.find((x) => x.status === "succeeded")?.download_url ?? "";
  const r = await page.request.get(url, { maxRedirects: 0 });
  expect(r.status()).toBe(302);

  expect(pageErrors).toEqual([]);
});
