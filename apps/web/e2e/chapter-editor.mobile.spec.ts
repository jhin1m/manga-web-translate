/**
 * Màn chương trên điện thoại (390×844, cảm ứng — project `mobile`): chương nháp → chạm "Dịch chương" (worker giả) →
 * công cụ Chữ kéo khung bằng 1 ngón → chạm chọn khối (tấm trượt) → chạm đúp sửa chữ → kéo khối → kéo tay nắm đổi cỡ →
 * chụm 2 ngón zoom + kéo nền → từng nút thanh công cụ đáy (Tẩy chữ vẽ 1 ngón, Văn bản kéo xuống để thu) → ⋯ › Xuất.
 * Mỗi bước: không cuộn ngang, không nút nào lọt ra ngoài màn. Tablet (dọc / ngang): rail trái + panel Văn bản đè canvas.
 * Đặt `E2E_SHOTS=<thư mục>` để lưu ảnh chụp màn hình các bước chính.
 */
import { join } from "node:path";
import { type CDPSession, expect, type Page, test } from "@playwright/test";
import { fileUrl, WEB_URL } from "./env.ts";
import { PNG_1PX, runFakeWorker } from "./fake-worker.ts";
import { apiReadyChapter, blockPanel, docPanel, login, pageThumbs, railButton, state, toolBar } from "./helpers.ts";

const headers = { origin: WEB_URL };
type Box = { id: string; x: number; y: number; w: number; h: number; text: string };
type Pt = { x: number; y: number };

const shot = async (page: Page, name: string) => {
  const dir = process.env.E2E_SHOTS;
  if (dir) await page.screenshot({ path: join(dir, `${name}.png`) });
};

/** Không cuộn ngang và không nút / hộp nổi nào lọt ra ngoài bề ngang màn (trừ dải cuộn ngang riêng của nó). */
async function expectFits(page: Page) {
  const out = await page.evaluate(() => {
    const doc = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth;
    const bad = [
      ...document.querySelectorAll<HTMLElement>(".cw button, .cw [role=dialog], .exp-menu, .cw-ctx-menu, .cw-run-pop"),
    ]
      .filter((el) => el.offsetParent !== null && !el.closest(".cw-thumbs-list, .cw-doctabs, .cw-tbody"))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.left < -1 || r.right > innerWidth + 1))
      .map(({ el, r }) => `${el.getAttribute("aria-label") ?? el.textContent?.trim()} [${r.left},${r.right}]`);
    const top = document.querySelector<HTMLElement>(".cw-top");
    return { doc, bad, topOverflow: top ? top.scrollWidth - top.clientWidth : 0 };
  });
  expect(out).toEqual({ doc: expect.any(Number), bad: [], topOverflow: expect.any(Number) });
  expect(out.doc).toBeLessThanOrEqual(0);
  expect(out.topOverflow).toBeLessThanOrEqual(1);
}

/** Chương nháp 1 ảnh (tạo + upload qua API, chưa commit) — màn chương sẽ có nút "Dịch chương". */
async function draftChapter(page: Page, number: string) {
  const created = await page.request.post("/api/chapters", {
    headers,
    data: {
      series_id: state.seriesId,
      number,
      files: [{ name: "1.png", content_type: "image/png", bytes: PNG_1PX.length }],
    },
  });
  expect(created.status()).toBe(201);
  const { chapter, files } = (await created.json()) as {
    chapter: { id: string };
    files: { url: string; fields: Record<string, string> }[];
  };
  const f = files[0];
  if (!f) throw new Error("no upload slot");
  const form = new FormData();
  for (const [k, v] of Object.entries(f.fields)) form.append(k, v);
  form.append("file", new Blob([new Uint8Array(PNG_1PX)], { type: "image/png" }));
  expect((await fetch(fileUrl(f.url), { method: "POST", body: form })).status).toBe(204);
  return chapter.id;
}

/** Chạm bằng CDP: Playwright chỉ có `tap`, không có kéo / chụm nhiều ngón. */
function touch(cdp: CDPSession) {
  const send = (type: "touchStart" | "touchMove" | "touchEnd", pts: Pt[]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pts.map((p, id) => ({ x: Math.round(p.x), y: Math.round(p.y), id })),
    });
  const lerp = (a: Pt, b: Pt, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  return {
    async drag(from: Pt, to: Pt, steps = 10) {
      await send("touchStart", [from]);
      for (let i = 1; i <= steps; i++) await send("touchMove", [lerp(from, to, i / steps)]);
      await send("touchEnd", []);
    },
    /** Hai ngón đối xứng quanh `c`, nửa khoảng cách từ `r0` tới `r1`, dời tâm thêm `shift`. */
    async pinch(c: Pt, r0: number, r1: number, shift: Pt = { x: 0, y: 0 }, steps = 10) {
      const at = (t: number) => {
        const r = r0 + (r1 - r0) * t;
        const m = { x: c.x + shift.x * t, y: c.y + shift.y * t };
        return [
          { x: m.x - r, y: m.y },
          { x: m.x + r, y: m.y },
        ];
      };
      await send("touchStart", at(0));
      for (let i = 1; i <= steps; i++) await send("touchMove", at(i / steps));
      await send("touchEnd", []);
    },
  };
}

/** Khung nhìn + khối của trang đang sửa (cùng instance module với app trong dev server). */
const editorState = (page: Page) =>
  page.evaluate(async () => {
    const m = await import(/* @vite-ignore */ "/src/features/editor/store.ts");
    const s = m.editorStore.getState();
    return { view: s.view, boxes: (s.doc?.text_boxes ?? []) as Box[], strokes: s.mask.strokes.length };
  });

/** Điểm trên màn hình của toạ độ page `(x, y)` theo khung nhìn hiện tại. */
async function screenAt(page: Page, x: number, y: number) {
  const { view } = await editorState(page);
  const frame = await page.locator(".ed-canvas").boundingBox();
  if (!frame) throw new Error("no canvas");
  return { x: frame.x + view.x + x * view.scale, y: frame.y + view.y + y * view.scale };
}

/**
 * Điểm trong khung canvas (tỉ lệ `rel` theo bề ngang / cao khung) không nằm trên khối nào, cách khối ≥ `gap` px màn
 * hình — chạm ở đó là chạm nền (kéo canvas / chụm), không chọn hay kéo khối.
 */
async function freePoint(page: Page, gap: number) {
  const { view, boxes } = await editorState(page);
  const f = await page.locator(".ed-canvas").boundingBox();
  if (!f) throw new Error("no canvas");
  const rel = [
    [0.5, 0.88],
    [0.2, 0.88],
    [0.8, 0.88],
    [0.5, 0.12],
    [0.2, 0.12],
    [0.8, 0.12],
    [0.5, 0.5],
  ] as const;
  const m = gap / view.scale;
  for (const [rx, ry] of rel) {
    const p = { x: f.x + rx * f.width, y: f.y + ry * f.height };
    const q = { x: (p.x - f.x - view.x) / view.scale, y: (p.y - f.y - view.y) / view.scale };
    if (!boxes.some((b) => q.x > b.x - m && q.x < b.x + b.w + m && q.y > b.y - m && q.y < b.y + b.h + m)) return p;
  }
  throw new Error("no free point on the canvas");
}

const savedBox = async (page: Page, pageId: string, id: string) => {
  const r = (await (await page.request.get(`/api/pages/${pageId}`)).json()) as { state: { text_boxes: Box[] } };
  return r.state.text_boxes.find((b) => b.id === id);
};

test("phone: translate, select, edit, move and resize a block by touch, use every bottom tool, export", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  const finger = touch(cdp);

  await login(page);
  const chapterId = await draftChapter(page, "8101");
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  const translate = page.getByRole("button", { name: "Dịch chương", exact: true });
  await expect(translate).toBeEnabled({ timeout: 30_000 });
  await expectFits(page);
  await shot(page, "phone-01-draft");
  // Chương nháp: nút Cắt mép trên thanh đáy mở tấm trượt Cắt mép, thu bằng ×.
  await page.getByRole("navigation", { name: "Công cụ" }).getByRole("button", { name: "Cắt mép", exact: true }).tap();
  const trim = page.getByRole("complementary", { name: "Cắt mép" });
  await expect(trim).toBeVisible();
  await expectFits(page);
  await trim.getByRole("button", { name: "Thu panel" }).tap();
  await expect(trim).toBeHidden();

  // Chạy dịch từ thanh trên (cụm Chạy vẫn ở thanh trên điện thoại).
  await translate.tap();
  let ready = false;
  const worker = runFakeWorker(state.token, () => ready, 60_000, {
    pagesPerSource: 2,
    capabilities: ["chapter.ingest", "page.prepare", "chapter.translate"],
  });
  await expect(pageThumbs(page).getByRole("button", { name: /· Xong$/ })).toHaveCount(2, { timeout: 30_000 });
  ready = true;
  await worker;
  await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
  await expect(page.getByRole("status", { name: "Khoá chương" })).toContainText("Bạn đang giữ khoá chương");
  // Thanh công cụ ở đáy màn, dải trang ngay trên nó, canvas chiếm phần giữa.
  const rail = page.getByRole("navigation", { name: "Công cụ" });
  const railBox = await rail.boundingBox();
  expect(railBox && railBox.y + railBox.height).toBeGreaterThan(830);
  await expect(rail.getByRole("button", { name: "Hoàn tác", exact: true })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Xuất", exact: true })).toHaveCount(0);
  await expectFits(page);
  await shot(page, "phone-02-main");
  const progress = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as {
    pages: { id: string; ord: number }[];
  };
  const pageId = progress.pages.find((p) => p.ord === 0)?.id ?? "";

  // Công cụ Chữ: 1 ngón kéo khung → khối mới, sửa chữ ngay trên ảnh.
  await railButton(page, "text").tap();
  await expect(toolBar(page, "Thêm chữ")).toBeVisible();
  await expectFits(page);
  const a = await screenAt(page, 120, 300);
  const b = await screenAt(page, 560, 520);
  await finger.drag(a, b);
  const edit = page.getByRole("textbox", { name: "Sửa chữ", exact: true });
  await expect(edit).toBeFocused();
  await edit.fill("Xin chào bạn");
  // Chạm nền canvas (ngoài khối) = xong sửa + bỏ chọn.
  const frame = await page.locator(".ed-canvas").boundingBox();
  if (!frame) throw new Error("no canvas");
  await page.touchscreen.tap(frame.x + 8, frame.y + 8);
  await expect(edit).toHaveCount(0);
  const created = (await editorState(page)).boxes.find((x) => x.text === "Xin chào bạn");
  if (!created) throw new Error("box not created");
  await expect(page.getByRole("status", { name: "Khoá chương" })).toContainText("Đã lưu", { timeout: 10_000 });
  await expect.poll(async () => (await savedBox(page, pageId, created.id))?.text).toBe("Xin chào bạn");

  // Chạm chọn khối → tấm trượt "Chọn & sửa" mở dưới canvas, trên thanh đáy.
  const center = async () => {
    const box = (await editorState(page)).boxes.find((x) => x.id === created.id) as Box;
    return { box, at: await screenAt(page, box.x + box.w / 2, box.y + box.h / 2) };
  };
  let c = await center();
  await page.touchscreen.tap(c.at.x, c.at.y);
  const sheet = blockPanel(page);
  await expect(sheet).toBeVisible();
  const sheetBox = await sheet.boundingBox();
  const railNow = await rail.boundingBox();
  expect(sheetBox && railNow && sheetBox.y + sheetBox.height).toBeLessThanOrEqual((railNow?.y ?? 0) + 1);
  await expect(page.getByRole("complementary", { name: "Danh sách trang" })).toBeHidden();
  await expectFits(page);
  await shot(page, "phone-03-sheet");

  // Chạm đúp sửa chữ trên ảnh (khối vẫn lộ trên canvas đã thấp đi).
  c = await center();
  await page.touchscreen.tap(c.at.x, c.at.y);
  await page.waitForTimeout(80);
  await page.touchscreen.tap(c.at.x, c.at.y);
  await expect(edit).toBeFocused();
  const editBox = await edit.boundingBox();
  const canvasBox = await page.locator(".ed-canvas").boundingBox();
  expect(editBox && canvasBox && editBox.y >= canvasBox.y - 1).toBe(true);
  await shot(page, "phone-04-editing");
  await edit.fill("Chào nhé");
  await page.touchscreen.tap(frame.x + 8, frame.y + 8);
  await expect(edit).toHaveCount(0);
  await expect.poll(async () => (await savedBox(page, pageId, created.id))?.text, { timeout: 10_000 }).toBe("Chào nhé");

  // Kéo khối bằng 1 ngón → khối dời theo.
  c = await center();
  await finger.drag(c.at, { x: c.at.x + 40, y: c.at.y + 30 });
  await expect
    .poll(async () => (await savedBox(page, pageId, created.id))?.x ?? 0, { timeout: 10_000 })
    .toBeGreaterThan(c.box.x + 20);

  // Kéo tay nắm góc dưới-phải (to cho ngón tay) → khối to ra. Đợi tấm trượt mở xong (canvas thôi đổi cỡ) rồi mới đo.
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(400);
  const before = (await center()).box;
  const corner = await screenAt(page, before.x + before.w, before.y + before.h);
  await finger.drag(corner, { x: corner.x + 30, y: corner.y + 30 });
  await expect
    .poll(async () => (await savedBox(page, pageId, created.id))?.w ?? 0, { timeout: 10_000 })
    .toBeGreaterThan(before.w + 10);
  await expectFits(page);

  // Chụm 2 ngón phóng to, rồi 1 ngón kéo nền để di chuyển canvas.
  await page.getByRole("button", { name: "Thu panel" }).tap();
  await expect(sheet).toBeHidden();
  const zoom = page.locator(".cw-pager .cw-zoom-btn");
  const fit = Number.parseInt((await zoom.textContent()) ?? "0", 10);
  await finger.pinch(await freePoint(page, 130), 30, 110);
  await expect.poll(async () => Number.parseInt((await zoom.textContent()) ?? "0", 10)).toBeGreaterThan(fit + 20);
  await expect(zoom).not.toHaveAttribute("data-fit", "true");
  const v1 = (await editorState(page)).view;
  const from = await freePoint(page, 30);
  await finger.drag(from, { x: from.x + (from.x < 200 ? 100 : -100), y: from.y + (from.y < 400 ? 100 : -100) });
  const v2 = (await editorState(page)).view;
  expect(Math.abs(v2.x - v1.x) + Math.abs(v2.y - v1.y)).toBeGreaterThan(40);
  await shot(page, "phone-05-zoomed");
  // Nút %: zoom khác → 100% → vừa khung.
  await zoom.tap();
  await zoom.tap();
  await expect(zoom).toHaveAttribute("data-fit", "true");
  await expectFits(page);

  // Từng nút của thanh đáy.
  await railButton(page, "ocr").tap();
  await expect(toolBar(page, "Quét chữ")).toBeVisible();
  await expectFits(page);
  await railButton(page, "brush").tap();
  await expect(toolBar(page, "Tuỳ chọn Tẩy chữ")).toBeVisible();
  await expectFits(page);
  const strokes = (await editorState(page)).strokes;
  await finger.drag(await screenAt(page, 100, 700), await screenAt(page, 300, 760));
  await expect.poll(async () => (await editorState(page)).strokes).toBe(strokes + 1);
  await shot(page, "phone-06-brush");
  await railButton(page, "select").tap();
  await railButton(page, "doc").tap();
  const doc = docPanel(page);
  await expect(doc).toBeVisible();
  await expect(doc.getByRole("tablist")).toBeVisible();
  await expect(page.getByLabel("Bản dịch trang 1 vùng 1", { exact: true })).toBeVisible();
  await expectFits(page);
  await shot(page, "phone-07-text-sheet");
  // Kéo đầu tấm trượt xuống = thu (đo sau khi tấm trượt đã trượt lên xong).
  await doc.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const head = await doc.locator(".cw-panel-head").boundingBox();
  if (!head) throw new Error("no sheet head");
  await finger.drag({ x: head.x + 60, y: head.y + 10 }, { x: head.x + 60, y: head.y + 180 });
  await expect(doc).toBeHidden();
  await rail.getByRole("button", { name: "Hoàn tác", exact: true }).tap();
  await expect(rail.getByRole("button", { name: "Làm lại", exact: true })).toBeEnabled();

  // Xuất từ menu ⋯ (thanh trên chỉ còn ‹, tên chương, cụm Chạy, ⋯).
  await page.getByRole("button", { name: /^Thêm thao tác/ }).tap();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Hoạt động", exact: true })).toBeVisible();
  await expectFits(page);
  await shot(page, "phone-08-more-menu");
  await menu.getByRole("menuitem", { name: "Xuất", exact: true }).tap();
  const dlg = page.getByRole("dialog", { name: "Xuất chương" });
  await expect(dlg).toBeVisible();
  await expectFits(page);
  await shot(page, "phone-09-export");
  await dlg.getByRole("button", { name: "Tải chương (.zip)", exact: true }).tap();
  await expect(dlg.getByText(/Đang chờ|Đang xuất/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  let exported = false;
  const exporter = runFakeWorker(state.token, () => exported, 60_000, { capabilities: ["chapter.export"] });
  const toast = page.getByRole("status").filter({ hasText: "Đã xuất xong" });
  await expect(toast.getByRole("button", { name: "Tải xuống" })).toBeVisible({ timeout: 60_000 });
  exported = true;
  await exporter;
  await expectFits(page);

  expect(pageErrors).toEqual([]);
});

for (const vp of [
  { name: "portrait", width: 820, height: 1180 },
  { name: "landscape", width: 1180, height: 820 },
]) {
  test.describe(`tablet ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    test(`tablet ${vp.name}: left rail stays, the text panel overlays the canvas without breaking the layout`, async ({
      page,
    }) => {
      await login(page);
      const chapterId = await apiReadyChapter(page, vp.name === "portrait" ? "8201" : "8202");
      await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
      await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
      const rail = await page.getByRole("navigation", { name: "Công cụ" }).boundingBox();
      expect(rail?.x).toBe(0);
      await expect(page.getByRole("complementary", { name: "Danh sách trang" })).toBeVisible();
      const width = async () => (await page.locator(".ed-canvas").boundingBox())?.width ?? 0;
      const before = await width();
      await expectFits(page);
      await railButton(page, "doc").tap();
      await expect(docPanel(page)).toBeVisible();
      // Panel nổi đè lên canvas: canvas giữ bề ngang; chạm nút rail không để lại tooltip đè lên panel.
      expect(await width()).toBe(before);
      await expect(page.locator(".cw-toolrail .cw-tip").filter({ visible: true })).toHaveCount(0);
      await expectFits(page);
      await shot(page, `tablet-${vp.name}`);
    });
  });
}
