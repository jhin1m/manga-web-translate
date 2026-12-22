/**
 * Popover cụm Chạy: ở mọi màn (chính, Phạm vi, Bước, Model, Ngôn ngữ), chữ nằm trọn trong khung — không phần tử nào có
 * nội dung rộng hơn chính nó — với giao diện English và Tiếng Việt, ở máy tính, tablet và điện thoại. Dùng trường hợp
 * chữ dài nhất: có trang tẩy tay (thêm câu "bỏ qua N trang"), tên model dài, chương nháp (lý do tắt phạm vi).
 * Nút mở popover: tên model dài cắt "…", icon robot và mũi tên giữ đúng cỡ.
 * Đặt `E2E_SHOTS_DIR` để chụp từng màn vào thư mục đó.
 */
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { apiReadyChapter, draftChapter, login, state } from "./helpers.ts";

const SHOTS = process.env.E2E_SHOTS_DIR;
const LONG_MODEL = "openrouter/anthropic/claude-sonnet-latest-extended-thinking-preview";

const DEVICES = [
  { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  { name: "tablet", use: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true } },
  { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
];
const LANGS = [
  {
    locale: "en-US",
    pop: "Run options",
    back: "Back",
    rows: { scope: /^Scope/, steps: /^Steps/, model: /^Model/, lang: /^Language/ },
  },
  {
    locale: "vi-VN",
    pop: "Tuỳ chọn chạy",
    back: "Quay lại",
    rows: { scope: /^Phạm vi/, steps: /^Bước/, model: /^Model/, lang: /^Ngôn ngữ/ },
  },
];

/** Chương có một trang tẩy tay và mọi bước AI dùng model tên dài. */
async function longestTexts(page: Page) {
  await page.route(/\/api\/chapters\/[0-9a-f-]{36}\/progress$/, async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { pages: { manual_cleanup: boolean }[] };
    const first = body.pages[0];
    if (first) first.manual_cleanup = true;
    await route.fulfill({ response: res, json: body });
  });
  await page.route("**/api/admin/settings", async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { slots: Record<string, string | null> };
    body.slots = { ocr: "long", translate: "long", proofread: "long" };
    await route.fulfill({ response: res, json: body });
  });
  await page.route("**/api/admin/providers", (route) =>
    route.fulfill({
      json: {
        providers: [{ id: "p", type: "openai", models: [{ id: "long", model_id: LONG_MODEL, vision: true }] }],
        secrets_configured: true,
      },
    }),
  );
}

/** Phần tử trong popover (kể cả chính nó) có nội dung rộng hơn khung của nó, dạng đọc được. */
const overflowing = (page: Page) =>
  page.locator(".cw-run-pop").evaluate((pop) =>
    [pop, ...pop.querySelectorAll<HTMLElement>("*:not(.sr-only, svg, svg *, option)")]
      // Phần tử inline có clientWidth 0: chữ của nó tính vào phần tử cha.
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth)
      .map((el) => `.${el.className} "${el.textContent?.slice(0, 60)}" ${el.scrollWidth} > ${el.clientWidth}`),
  );

/** Icon trong nút mở popover: bề rộng đang vẽ và bề rộng gốc (thuộc tính `width` của svg). */
const triggerIcons = (page: Page) =>
  page
    .locator(".cw-run-model svg")
    .evaluateAll((els) =>
      els.map((el) => ({ drawn: el.getBoundingClientRect().width, own: Number(el.getAttribute("width")) })),
    );

for (const device of DEVICES) {
  for (const lang of LANGS) {
    test.describe(`${device.name}, ${lang.locale}`, () => {
      test.use({ ...device.use, locale: lang.locale });

      test("every screen of the run popover keeps its text inside the frame", async ({ page }) => {
        const pop = page.getByRole("dialog", { name: lang.pop });
        const check = async (screen: string) => {
          expect.soft(await overflowing(page), `${screen}: chữ tràn khung`).toEqual([]);
          const box = await pop.boundingBox();
          expect.soft(box?.x, `${screen}: mép trái`).toBeGreaterThanOrEqual(0);
          expect
            .soft((box?.x ?? 0) + (box?.width ?? 0), `${screen}: mép phải`)
            .toBeLessThanOrEqual(device.use.viewport.width);
          if (SHOTS) await page.screenshot({ path: join(SHOTS, `${device.name}-${lang.locale}-${screen}.png`) });
        };
        const visit = async (row: RegExp, screen: string) => {
          await pop.getByRole("button", { name: row }).click();
          await expect(pop.getByRole("button", { name: lang.back, exact: true })).toBeVisible();
          await check(screen);
          await pop.getByRole("button", { name: lang.back, exact: true }).click();
        };
        const n = DEVICES.indexOf(device) * LANGS.length + LANGS.indexOf(lang);

        await login(page);
        await longestTexts(page);
        const ready = await apiReadyChapter(page, String(9600 + n), { pagesPerSource: 2 });
        await page.goto(`/s/${state.seriesId}/c/${ready}`);
        await page.locator(".cw-run-model").click();
        await expect(pop.getByRole("button", { name: lang.rows.model })).toContainText(LONG_MODEL);
        const icons = await triggerIcons(page);
        expect(icons).toHaveLength(2);
        for (const { drawn, own } of icons) expect.soft(drawn, "icon trên nút mở popover bị co").toBeCloseTo(own, 1);
        // Máy tính hiện tên model trên nút: tên dài cắt "…" trong nút (tablet, điện thoại chỉ còn icon).
        if (device.name === "desktop") {
          const name = page.locator(".cw-run-model-name");
          await expect(name).toHaveCSS("text-overflow", "ellipsis");
          expect.soft(await name.evaluate((el) => el.scrollWidth > el.clientWidth), "tên model cắt").toBe(true);
          expect
            .soft(await page.locator(".cw-run-model").evaluate((el) => el.scrollWidth <= el.clientWidth), "nút tràn")
            .toBe(true);
        }
        await check("main");
        await visit(lang.rows.scope, "scope");
        await visit(lang.rows.steps, "steps");
        await visit(lang.rows.model, "model");
        await visit(lang.rows.lang, "language");

        const draft = await draftChapter(page, String(9610 + n));
        await page.goto(`/s/${state.seriesId}/c/${draft}`);
        await page.locator(".cw-run-model").click();
        await visit(lang.rows.scope, "draft-scope");
        await visit(lang.rows.steps, "draft-steps");
      });
    });
  }
}
