/**
 * Laptop có cả bàn di chuột lẫn màn cảm ứng: con trỏ chính là chuột (`pointer: fine`) nhưng vẫn có ngón tay
 * (`any-pointer: coarse`). Màn chương dùng kiểu cảm ứng: chạm góc ảnh gốc không xoá ảnh, ⋯ và mục menu ≥ 44px, menu không
 * che ⋯. Playwright không có tuỳ chọn cho máy lai (`hasTouch` đổi cả con trỏ chính thành ngón tay) nên đặt loại con trỏ
 * bằng cờ khởi động Chromium — cờ áp cho cả trình duyệt, vì vậy nằm ở file riêng — và chạm qua CDP.
 */
import { type CDPSession, expect, type Page, test } from "@playwright/test";
import {
  apiReadyChapter,
  centerOf,
  columnMenuClear,
  draftChapter,
  login,
  pageThumbs,
  sizes,
  state,
  trackWrites,
} from "./helpers.ts";

// Bit của Blink: 2 = coarse, 4 = fine.
test.use({
  viewport: { width: 1366, height: 768 },
  launchOptions: { args: ["--blink-settings=availablePointerTypes=6,primaryPointerType=4"] },
});

const tap = async (cdp: CDPSession, at: { x: number; y: number }) => {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

/** Cờ khởi động còn tác dụng: nếu Chromium bỏ cờ này thì test phải hỏng ở đây chứ không âm thầm kiểm máy chỉ có chuột. */
const expectHybrid = async (page: Page) =>
  expect(
    await page.evaluate(() => ["(pointer: fine)", "(any-pointer: coarse)"].map((q) => matchMedia(q).matches)),
  ).toEqual([true, true]);

test("touch laptop: tapping the corner of a source thumbnail opens it and never deletes it; ⋯ deletes it", async ({
  page,
}) => {
  await login(page);
  const chapterId = await draftChapter(page, "8261", 3);
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
  await expectHybrid(page);
  const cdp = await page.context().newCDPSession(page);
  const sources = page.getByRole("complementary", { name: "Danh sách ảnh gốc" });
  const thumbs = sources.locator(".cw-thumb");
  await expect(thumbs).toHaveCount(3);
  const writes = trackWrites(page);
  for (const n of [2, 3]) {
    const r = await thumbs.nth(n - 1).boundingBox();
    if (!r) throw new Error("no thumbnail");
    await tap(cdp, { x: r.x + r.width - 10, y: r.y + 14 });
    await expect.soft(thumbs.nth(n - 1), `chạm góc ảnh ${n}`).toHaveAttribute("aria-current", "page");
  }
  await page.waitForTimeout(300);
  expect(writes).toEqual([]);
  await expect(sources.getByRole("button", { name: /^(Xoá|Khôi phục) ảnh/ })).toHaveCount(0);

  // Quá khoảng chặn chạm ma (400ms) của ⋯ vừa hiện.
  await page.waitForTimeout(450);
  await tap(cdp, await centerOf(sources.getByRole("button", { name: "Thao tác ảnh 3", exact: true })));
  await expect(page.getByRole("menu", { name: "Ảnh 3", exact: true })).toHaveCount(1);
  expect(await columnMenuClear(page)).toEqual([]);
  await tap(cdp, await centerOf(page.getByRole("menuitem", { name: "Xoá ảnh 3", exact: true })));
  await expect(thumbs.nth(2)).toHaveAccessibleName("Ảnh 3 · Đã xoá");
  await expect.poll(() => writes.length).toBe(1);
});

test("touch laptop: the last page's ⋯ is 44px and its menu never covers it; tapping ⋯ again never writes", async ({
  page,
}) => {
  await login(page);
  const chapterId = await apiReadyChapter(page, "8262", { pagesPerSource: 10 });
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
  await expectHybrid(page);
  const cdp = await page.context().newCDPSession(page);
  await pageThumbs(page).locator(".cw-thumb").nth(9).click();
  const more = pageThumbs(page).getByRole("button", { name: "Thao tác trang 10", exact: true });
  await more.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  const writes = trackWrites(page);
  const at = await centerOf(more);
  await tap(cdp, at);
  await expect(page.getByRole("menu", { name: "Trang 10" })).toHaveCount(1);
  expect.soft(await columnMenuClear(page)).toEqual([]);
  for (const s of await sizes(page, ".cw-ctx-menu > button, .cw-thumb-act, .cw-more")) {
    expect.soft(s.h).toBeGreaterThanOrEqual(44);
    expect.soft(s.w).toBeGreaterThanOrEqual(44);
  }
  await tap(cdp, at);
  await expect.soft(page.getByRole("menu")).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(writes).toEqual([]);
});
