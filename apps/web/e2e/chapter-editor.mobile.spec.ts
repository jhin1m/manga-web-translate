/**
 * Màn chương trên điện thoại (390×844, cảm ứng — project `mobile`): chương nháp → chạm "Dịch chương" (worker giả) →
 * công cụ Chữ kéo khung bằng 1 ngón → chạm chọn khối (tấm trượt) → chạm đúp sửa chữ → kéo khối → kéo tay nắm đổi cỡ →
 * chụm 2 ngón zoom + kéo nền → từng nút thanh công cụ đáy (Tẩy chữ vẽ 1 ngón, Văn bản kéo xuống để thu) → ⋯ › Xuất.
 * Mỗi bước: không cuộn ngang, không nút nào lọt ra ngoài màn, mọi nút / ô / chip ≥ 44px (cả lúc thanh trên hiện "Chưa
 * lưu…"). Chụm khi ngón đầu nằm trên khối / tay nắm: canvas zoom, khối không dời / đổi cỡ, không ghi lịch sử. Chạm chọn
 * rồi kéo ngay: tấm trượt chỉ mở sau khi nhấc ngón. Tablet (dọc / ngang): rail trái + panel Văn bản đè canvas. Dải ảnh
 * nhỏ (ảnh gốc của chương nháp, trang của chương đã dịch): chạm vào tâm ảnh nhỏ luôn trúng chính nó — nút ⋯ của ảnh đang
 * mở nằm cạnh, không đè lên ảnh nhỏ nào; xoá / khôi phục ảnh gốc qua ⋯. Chạm 2–3 lần liên tiếp vào chỗ cũ của ảnh nhỏ
 * bên phải ảnh đang mở (⋯ vừa hiện đúng chỗ đó): lần bấm ⋯ quá sớm bị bỏ qua, menu ⋯ mở phía trên dải nên không che ⋯
 * hay ảnh nhỏ nào — không đổi thứ tự, không xoá / ẩn gì. Điện thoại xoay ngang thấp (667×320, 640×300): phía trên dải
 * không đủ chỗ cho cả menu ⋯ nên menu thấp lại và cuộn bên trong, vẫn không đè dải; chạm ⋯ lần nữa chỉ đóng menu. Quét
 * chiều cao 270–392 ở bề ngang 667: menu cuộn được thì mục cuối còn thấy luôn bị cắt khoảng một nửa. Điện thoại lớn xoay
 * ngang dùng bố cục tablet (932×430, 844×390) và máy cảm ứng ở bố cục máy tính (1366×1024): menu nằm bên trái cột trang,
 * ⋯ và mục menu ≥ 44px, cột ảnh gốc cũng dùng ⋯ thay nút xoá ở góc; dùng chuột giữ cỡ cũ.
 * Đặt `E2E_SHOTS=<thư mục>` để lưu ảnh chụp màn hình các bước chính.
 */
import { join } from "node:path";
import { type CDPSession, expect, type Locator, type Page, test } from "@playwright/test";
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

/**
 * Nút / ô / chip bấm được nhỏ hơn 44px trên cả trang (cách đo như `smallTargets` của app-screens.mobile.spec.ts, thêm
 * link, mục menu và textarea): ô nhập chỉ xét chiều cao. Kèm chữ trạng thái lưu trên thanh trên lúc đo (cùng một lần
 * đọc).
 */
const smallTargets = (page: Page) =>
  page.evaluate(() => {
    const sel = [
      "button",
      "summary",
      "select",
      "a",
      "[role=menuitem]",
      'input:not([type="checkbox"], [type="radio"], [type="file"], [type="hidden"], [type="color"])',
      "textarea",
    ].join(",");
    const small: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
      const field = el.matches("input, select, textarea");
      if (r.height < 44 || (!field && r.width < 44)) {
        const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
        small.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return { small, save: document.querySelector(".cw-top .cw-edit")?.textContent ?? "" };
  });

/** Điện thoại: `expectFits` + mọi nút / ô / chip đang hiện ≥ 44px. */
async function expectPhoneFits(page: Page) {
  await expectFits(page);
  expect((await smallTargets(page)).small).toEqual([]);
}

/**
 * Dải ảnh nhỏ: `elementFromPoint` tại tâm mỗi thumbnail phải là chính thumbnail đó (không nút nào phủ lên), và vùng chạm
 * của nút ⋯ không giao với thumbnail nào. Trả chỗ sai (rỗng = đạt) + số thumbnail, nhãn các nút ⋯ đang hiện.
 */
const thumbHits = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    const name = (el: Element | null | undefined) => el?.getAttribute("aria-label") ?? el?.tagName ?? "null";
    const thumbs = [...document.querySelectorAll<HTMLElement>(".cw-thumbs-list .cw-thumb")];
    for (const el of thumbs) {
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit?.closest(".cw-thumb") !== el) bad.push(`tâm ${name(el)} trúng ${name(hit?.closest("button") ?? hit)}`);
    }
    const acts = [...document.querySelectorAll<HTMLElement>(".cw-thumbs-list .cw-thumb-act")];
    for (const act of acts) {
      const a = act.getBoundingClientRect();
      for (const el of thumbs) {
        const r = el.getBoundingClientRect();
        if (a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom)
          bad.push(`${name(act)} đè lên ${name(el)}`);
      }
    }
    return { bad, thumbs: thumbs.length, acts: acts.map(name) };
  });

/**
 * Bấm ⋯ ngay sau khi nút vừa hiện / dời chỗ bị bỏ qua (`tap-guard.ts`, 400ms): chờ quá khoảng đó trước khi chạm ⋯ thật.
 */
const settle = (page: Page) => page.waitForTimeout(450);

/** Thứ nằm dưới điểm (x, y): tên mục menu / nút / ảnh nhỏ. */
const hitAt = (page: Page, at: Pt) =>
  page.evaluate(({ x, y }) => {
    const h = document.elementFromPoint(x, y);
    const el = h?.closest("[role=menuitem], button") ?? h;
    return el?.getAttribute("aria-label") ?? el?.textContent?.trim() ?? "null";
  }, at);

/** Menu đang mở phải nằm hẳn phía trên dải ảnh nhỏ (không che nút ⋯ hay ảnh nhỏ nào) và trong màn. Rỗng = đạt. */
const menuClear = (page: Page) =>
  page.evaluate(() => {
    const menu = document.querySelector(".cw-ctx-menu")?.getBoundingClientRect();
    const strip = document.querySelector(".cw-thumbs")?.getBoundingClientRect();
    if (!menu || !strip) return [`menu: ${!!menu}, dải ảnh: ${!!strip}`];
    const bad: string[] = [];
    if (menu.bottom > strip.top) bad.push(`đáy menu ${Math.round(menu.bottom)} > đầu dải ${Math.round(strip.top)}`);
    if (menu.top < 0) bad.push(`đỉnh menu ${Math.round(menu.top)} < 0`);
    for (const act of document.querySelectorAll(".cw-thumbs-list .cw-thumb-act")) {
      const a = act.getBoundingClientRect();
      if (a.left < menu.right && menu.left < a.right && a.top < menu.bottom && menu.top < a.bottom)
        bad.push(`menu che ${act.getAttribute("aria-label")}`);
    }
    return bad;
  });

/** Tâm phần tử trên màn. */
const centerOf = async (el: Locator): Promise<Pt> => {
  const r = await el.boundingBox();
  if (!r) throw new Error("no box");
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

/**
 * Mọi request khác GET mà trang gửi đi kể từ lúc gọi, trừ khoá sửa chương (`/lock`: giữ chỗ / gia hạn định kỳ, không
 * đổi dữ liệu chương).
 */
const trackWrites = (page: Page) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() !== "GET" && !path.endsWith("/lock")) writes.push(`${r.method()} ${path} ${r.postData() ?? ""}`);
  });
  return writes;
};

/**
 * Menu đang mở thấp hơn nội dung của nó (cuộn bên trong): cuộn bằng ngón tới cuối thì menu vẫn mở, vẫn nằm hẳn trên dải,
 * mục cuối hiện trọn trong menu và chạm được (không gì đè lên). Trả tên mục cuối.
 */
async function scrollMenuToLast(page: Page, cdp: CDPSession) {
  const menu = page.locator(".cw-ctx-menu");
  const { scroll, client } = await menu.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
  expect(scroll, "menu thấp hơn nội dung của nó (phải cuộn bên trong)").toBeGreaterThan(client);
  const box = await menu.boundingBox();
  if (!box) throw new Error("no menu");
  // Vuốt lên từ gần đáy menu, quãng dài hơn phần bị khuất.
  await cdp.send("Input.synthesizeScrollGesture", {
    x: Math.round(box.x + box.width / 2),
    y: Math.round(box.y + box.height - 12),
    yDistance: -(scroll - client + 40),
    gestureSourceType: "touch",
  });
  await expect.poll(() => menu.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1);
  await expect(menu).toHaveCount(1);
  expect(await menuClear(page)).toEqual([]);
  const last = await page.evaluate(() => {
    const m = document.querySelector(".cw-ctx-menu")?.getBoundingClientRect();
    const items = document.querySelectorAll(".cw-ctx-menu > button");
    const l = items[items.length - 1]?.getBoundingClientRect();
    if (!m || !l) return null;
    return {
      label: items[items.length - 1]?.textContent?.trim() ?? "",
      inside: l.top >= m.top - 0.5 && l.bottom <= m.bottom + 0.5,
      at: { x: (l.left + l.right) / 2, y: (l.top + l.bottom) / 2 },
    };
  });
  if (!last) throw new Error("no menu item");
  expect(last.inside, `"${last.label}" hiện trọn trong menu`).toBe(true);
  expect(await hitAt(page, last.at)).toBe(last.label);
  return last.label;
}

/**
 * Menu đang mở cuộn bên trong (thấp hơn nội dung): mục cuối còn thấy được (dù chỉ một phần) và phần chiều cao của nó
 * đang hiện (0–1), mục đang focus có hiện trọn không, cùng các mục thấp hơn 44px. `null` khi menu không cuộn (hiện đủ
 * mục).
 */
const menuPeek = (page: Page) =>
  page.evaluate(() => {
    const menu = document.querySelector<HTMLElement>(".cw-ctx-menu");
    if (!menu || menu.scrollHeight <= menu.clientHeight) return null;
    const top = menu.getBoundingClientRect().top + menu.clientTop;
    const bottom = top + menu.clientHeight;
    let last = { label: "", seen: 0 };
    let focusWhole = false;
    const small: string[] = [];
    for (const b of menu.querySelectorAll(":scope > button")) {
      const r = b.getBoundingClientRect();
      const label = b.textContent?.trim() ?? "";
      if (r.height < 44) small.push(`${label} ${r.height}px`);
      const seen = Math.min(bottom, r.bottom) - Math.max(top, r.top);
      if (seen > 0.5) last = { label, seen: seen / r.height };
      if (b === document.activeElement) focusWhole = seen >= r.height - 0.5;
    }
    return { ...last, focusWhole, small };
  });

/** Ảnh gốc của chương theo thứ tự ghép: `id:skip`. */
const sourceFiles = async (page: Page, chapterId: string) =>
  (
    (await (await page.request.get(`/api/chapters/${chapterId}`)).json()) as {
      source_files: { id: string; ord: number; skip: string | null }[];
    }
  ).source_files
    .sort((a, b) => a.ord - b.ord)
    .map((f) => `${f.id}:${f.skip}`);

/** Chương nháp `count` ảnh (tạo + upload qua API, chưa commit) — màn chương sẽ có nút "Dịch chương". */
async function draftChapter(page: Page, number: string, count = 1) {
  const created = await page.request.post("/api/chapters", {
    headers,
    data: {
      series_id: state.seriesId,
      number,
      files: Array.from({ length: count }, (_, i) => ({
        name: `${i + 1}.png`,
        content_type: "image/png",
        bytes: PNG_1PX.length,
      })),
    },
  });
  expect(created.status()).toBe(201);
  const { chapter, files } = (await created.json()) as {
    chapter: { id: string };
    files: { url: string; fields: Record<string, string> }[];
  };
  expect(files).toHaveLength(count);
  for (const f of files) {
    const form = new FormData();
    for (const [k, v] of Object.entries(f.fields)) form.append(k, v);
    form.append("file", new Blob([new Uint8Array(PNG_1PX)], { type: "image/png" }));
    expect((await fetch(fileUrl(f.url), { method: "POST", body: form })).status).toBe(204);
  }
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

/** Khung nhìn + khối + lịch sử của trang đang sửa (cùng instance module với app trong dev server). */
const editorState = (page: Page) =>
  page.evaluate(async () => {
    const m = await import(/* @vite-ignore */ "/src/features/editor/store.ts");
    const s = m.editorStore.getState();
    return {
      view: s.view,
      boxes: (s.doc?.text_boxes ?? []) as Box[],
      strokes: s.mask.strokes.length,
      past: s.history.past.length,
      selection: s.selection,
      save: s.save.status,
    };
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
  await expectPhoneFits(page);
  await shot(page, "phone-01-draft");
  // Chương nháp: nút Cắt mép trên thanh đáy mở tấm trượt Cắt mép, thu bằng ×.
  await page.getByRole("navigation", { name: "Công cụ" }).getByRole("button", { name: "Cắt mép", exact: true }).tap();
  const trim = page.getByRole("complementary", { name: "Cắt mép" });
  await expect(trim).toBeVisible();
  await expectPhoneFits(page);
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
  await expectPhoneFits(page);
  // Dải trang: ⋯ của trang đang mở nằm cạnh thumbnail, chạm vào tâm thumbnail nào cũng trúng chính nó.
  expect(await thumbHits(page)).toEqual({ bad: [], thumbs: 2, acts: ["Thao tác trang 1"] });
  await shot(page, "phone-02-main");
  const progress = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as {
    pages: { id: string; ord: number }[];
  };
  const pageId = progress.pages.find((p) => p.ord === 0)?.id ?? "";

  // Công cụ Chữ: 1 ngón kéo khung → khối mới, sửa chữ ngay trên ảnh.
  await railButton(page, "text").tap();
  await expect(toolBar(page, "Thêm chữ")).toBeVisible();
  await expectPhoneFits(page);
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
  // Vừa sửa: thanh trên hiện trạng thái chưa lưu (chữ dài nhất) — ⋯, ‹, chip và cụm Chạy vẫn ≥ 44px, không bị bóp.
  const unsaved = await smallTargets(page);
  expect(unsaved.save).toMatch(/Chưa lưu|Đang lưu/);
  expect(unsaved.small).toEqual([]);
  await expectFits(page);
  await shot(page, "phone-02b-unsaved");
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
  await expectPhoneFits(page);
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
  await expectPhoneFits(page);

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
  await expectPhoneFits(page);

  // Từng nút của thanh đáy.
  await railButton(page, "ocr").tap();
  await expect(toolBar(page, "Quét chữ")).toBeVisible();
  await expectPhoneFits(page);
  await railButton(page, "brush").tap();
  await expect(toolBar(page, "Tuỳ chọn Tẩy chữ")).toBeVisible();
  await expectPhoneFits(page);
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
  await expectPhoneFits(page);
  // Bảng Văn bản: dòng ảo cao theo ô Dịch 44px — ô nằm gọn trong dòng, dòng sau bắt đầu đúng chỗ dòng trước hết.
  const tableRows = await doc.locator(".cw-tbody .cw-tr").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const t = el.querySelector("textarea")?.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, ta: t ? { top: t.top, bottom: t.bottom, h: t.height } : null };
    }),
  );
  expect(tableRows.length).toBeGreaterThan(1);
  for (const [i, row] of tableRows.entries()) {
    expect(row.ta?.h).toBeGreaterThanOrEqual(44);
    expect(row.ta?.top).toBeGreaterThanOrEqual(row.top);
    expect(row.ta?.bottom).toBeLessThanOrEqual(row.bottom);
    const next = tableRows[i + 1];
    if (next) expect(next.top).toBeCloseTo(row.bottom, 0);
  }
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
  await expectPhoneFits(page);
  await shot(page, "phone-08-more-menu");
  await menu.getByRole("menuitem", { name: "Xuất", exact: true }).tap();
  const dlg = page.getByRole("dialog", { name: "Xuất chương" });
  await expect(dlg).toBeVisible();
  await expectPhoneFits(page);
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
  await expectPhoneFits(page);

  expect(pageErrors).toEqual([]);
});

// Cùng một cách ở mọi bố cục có cảm ứng: dải ngang của điện thoại, cột dọc của tablet và của máy tính.
for (const { name, number, viewport } of [
  { name: "phone", number: "8211", viewport: { width: 390, height: 844 } },
  { name: "touch 932×430", number: "8214", viewport: { width: 932, height: 430 } },
  { name: "touch 1366×1024", number: "8215", viewport: { width: 1366, height: 1024 } },
]) {
  test(`${name}: tapping a source thumbnail (middle or corner) opens that image and never deletes one; ⋯ deletes and restores it`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const fits = () => (name === "phone" ? expectPhoneFits(page) : expectFits(page));
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    /** Mọi request đổi ảnh gốc (xoá / khôi phục / cắt mép / đổi thứ tự) gửi lên server. */
    const writes: string[] = [];
    page.on("request", (r) => {
      if (r.method() !== "GET" && /\/source-files\//.test(r.url())) writes.push(`${r.method()} ${r.postData() ?? ""}`);
    });
    await login(page);
    const chapterId = await draftChapter(page, number, 3);
    const skips = async () =>
      (
        (await (await page.request.get(`/api/chapters/${chapterId}`)).json()) as {
          source_files: { ord: number; skip: string | null }[];
        }
      ).source_files
        .sort((a, b) => a.ord - b.ord)
        .map((f) => f.skip);
    await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
    await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
    const sources = page.getByRole("complementary", { name: "Danh sách ảnh gốc" });
    const thumbs = sources.locator(".cw-thumb");
    await expect(thumbs).toHaveCount(3);
    expect(await skips()).toEqual([null, null, null]);
    await fits();
    await shot(page, `${name.replace(/ /g, "-")}-10-sources`);

    // Chạm vào tâm rồi góc trên phải (chỗ nút xoá của màn dùng chuột) từng ảnh nhỏ (cả ảnh đang mở, cả khi ⋯ đứng trước / sau nó) → mở đúng ảnh đó, không xoá ảnh nào;
    // ⋯ chỉ ở ảnh đang mở và không đè lên ảnh nhỏ nào. Kiểm mềm để lượt hỏng vẫn chạy hết và báo đủ các request đã gửi.
    for (const n of [1, 2, 3, 2, 1, 3]) {
      const thumb = thumbs.nth(n - 1);
      const r = await thumb.boundingBox();
      if (!r) throw new Error(`no thumbnail ${n}`);
      await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      await expect.soft(thumb, `chạm tâm ảnh ${n}`).toHaveAttribute("aria-current", "page");
      // Đo lại: mở ảnh thì các ảnh nhỏ phía sau dời chỗ.
      const now = (await thumb.boundingBox()) ?? r;
      await page.touchscreen.tap(now.x + now.width - 10, now.y + 14);
      await expect.soft(thumb, `chạm góc ảnh ${n}`).toHaveAttribute("aria-current", "page");
      await expect.soft(page.getByRole("img", { name: `Ảnh gốc ${n}`, exact: true })).toBeVisible();
      await expect.soft(page.getByRole("menu")).toHaveCount(0);
      expect.soft(await thumbHits(page), `sau khi chạm ảnh ${n}`).toEqual({
        bad: [],
        thumbs: 3,
        acts: [`Thao tác ảnh ${n}`],
      });
    }
    expect(writes).toEqual([]);
    expect(await skips()).toEqual([null, null, null]);
    await expect(sources).not.toContainText("đã bỏ");
    // Máy cảm ứng: không có nút Xoá / Khôi phục ở góc từng ảnh.
    await expect(sources.getByRole("button", { name: /^(Xoá|Khôi phục) ảnh/ })).toHaveCount(0);

    // ⋯ của ảnh đang mở → menu ảnh sẵn có: Xoá ảnh 3 (lưu bỏ qua lên server), ảnh vẫn mở; ⋯ lần nữa → Khôi phục ảnh 3.
    const more = sources.getByRole("button", { name: "Thao tác ảnh 3", exact: true });
    await settle(page);
    await more.tap();
    const menu = page.getByRole("menu", { name: "Ảnh 3", exact: true });
    await expect(menu.getByRole("menuitem", { name: "Xoá ảnh 3", exact: true })).toBeVisible();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    if (name !== "phone") expect(await columnMenuClear(page)).toEqual([]);
    for (const s of await sizes(page, ".cw-ctx-menu > button, .cw-thumb-act")) {
      expect(s.h).toBeGreaterThanOrEqual(44);
      expect(s.w).toBeGreaterThanOrEqual(44);
    }
    await fits();
    await shot(page, `${name.replace(/ /g, "-")}-11-source-menu`);
    await menu.getByRole("menuitem", { name: "Xoá ảnh 3", exact: true }).tap();
    await expect(menu).toHaveCount(0);
    await expect(thumbs.nth(2)).toHaveAccessibleName("Ảnh 3 · Đã xoá");
    await expect(sources).toContainText("đã bỏ 1");
    await expect.poll(skips).toEqual([null, null, "user"]);
    await expect(thumbs.nth(2)).toHaveAttribute("aria-current", "page");
    expect(await thumbHits(page)).toEqual({ bad: [], thumbs: 3, acts: ["Thao tác ảnh 3"] });
    // Đầu dải dài ra ("đã bỏ 1") đẩy cả dải sang phải: ⋯ vừa dời chỗ.
    await settle(page);
    await more.tap();
    await menu.getByRole("menuitem", { name: "Khôi phục ảnh 3", exact: true }).tap();
    await expect(thumbs.nth(2)).toHaveAccessibleName("Ảnh 3");
    await expect(sources).not.toContainText("đã bỏ");
    await expect.poll(skips).toEqual([null, null, null]);
    expect(await thumbHits(page)).toEqual({ bad: [], thumbs: 3, acts: ["Thao tác ảnh 3"] });
    await fits();

    expect(pageErrors).toEqual([]);
  });
}

test("phone: tapping the old spot of a source thumbnail right of the open one 2–3 times in a row never reorders or deletes an image; the ⋯ menu opens above the strip", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  /** Mọi request đổi ảnh gốc (xoá / khôi phục / cắt mép / đổi thứ tự) gửi lên server. */
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" && /\/source-files\//.test(r.url()))
      writes.push(`${r.method()} ${r.url().split("/source-files/")[1]} ${r.postData() ?? ""}`);
  });
  await login(page);
  const chapterId = await draftChapter(page, "8212", 5);
  const files = () => sourceFiles(page, chapterId);
  const initial = await files();
  expect(initial).toHaveLength(5);
  expect(initial.every((f) => f.endsWith(":null"))).toBe(true);
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
  const sources = page.getByRole("complementary", { name: "Danh sách ảnh gốc" });
  const thumbs = sources.locator(".cw-thumb");
  const menu = page.getByRole("menu");
  await expect(thumbs).toHaveCount(5);
  await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
  // Tâm các ảnh nhỏ khi ảnh 1 đang mở, đo một lần: mọi lần chạm sau dùng lại đúng chỗ này, như ngón tay không dời.
  const old: Pt[] = [];
  for (const t of await thumbs.all()) {
    const r = await t.boundingBox();
    if (!r) throw new Error("no thumbnail");
    old.push({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  }

  // [ảnh nhắm, khoảng cách giữa các lần chạm (ms)]: chạm đúp; chạm ba nhanh; chạm ba như probe review (lần 3 khoảng
  // 400ms sau lần 1); chạm ba chậm (lần 2 đã quá khoảng chặn nên mở menu, lần 3 phải trúng lại ⋯ chứ không trúng mục menu).
  const runs: [number, number[]][] = [
    [2, [120]],
    [3, [120]],
    [2, [120, 120]],
    [3, [120, 120]],
    [2, [120, 300]],
    [3, [120, 300]],
    [2, [450, 450]],
    [3, [450, 450]],
  ];
  for (const [n, gaps] of runs) {
    const at = old[n - 1] as Pt;
    await page.touchscreen.tap(at.x, at.y);
    for (const gap of gaps) {
      await page.waitForTimeout(gap);
      await page.touchscreen.tap(at.x, at.y);
    }
    const what = `chạm ${gaps.length + 1} lần vào chỗ cũ của ảnh ${n}, cách ${gaps.join(" / ")}ms`;
    await expect.soft(thumbs.nth(n - 1), what).toHaveAttribute("aria-current", "page");
    // Chỗ cũ của ảnh nhỏ giờ là ⋯ vừa hiện: các lần chạm sau lần đầu đều rơi vào ⋯.
    expect.soft(await hitAt(page, at), what).toBe(`Thao tác ảnh ${n}`);
    // Chạm đúp / chạm ba nhanh: lần bấm ⋯ ngay sau khi nó hiện bị bỏ qua, không mở menu.
    if (gaps.every((g) => g < 200)) await expect.soft(menu, what).toHaveCount(0);
    if (await menu.count()) {
      expect.soft(await menuClear(page), what).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
    }
    expect.soft(writes, what).toEqual([]);
    await thumbs.nth(0).tap();
    await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
  }
  expect(writes).toEqual([]);
  expect(await files()).toEqual(initial);

  // Menu ⋯ mở phía trên dải: không che ⋯ (chạm ⋯ lần nữa đóng menu) hay ảnh nhỏ nào.
  await thumbs.nth(2).tap();
  await expect(thumbs.nth(2)).toHaveAttribute("aria-current", "page");
  const more = sources.getByRole("button", { name: "Thao tác ảnh 3", exact: true });
  await settle(page);
  await more.tap();
  await expect(menu).toHaveCount(1);
  await expect(more).toHaveAttribute("aria-expanded", "true");
  expect(await menuClear(page)).toEqual([]);
  await expectPhoneFits(page);
  await shot(page, "phone-12-source-menu-above-strip");
  await more.tap();
  await expect(menu).toHaveCount(0);
  // Đang mở menu mà chạm vào tâm một ảnh nhỏ: chỉ đóng menu và mở ảnh đó.
  for (const n of [1, 2, 3, 4, 5]) {
    await settle(page);
    await sources.getByRole("button", { name: /^Thao tác ảnh / }).tap();
    await expect(menu).toHaveCount(1);
    expect.soft(await menuClear(page), `menu trước khi chạm ảnh ${n}`).toEqual([]);
    const r = await thumbs.nth(n - 1).boundingBox();
    if (!r) throw new Error(`no thumbnail ${n}`);
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await expect.soft(menu, `chạm tâm ảnh ${n} khi menu đang mở`).toHaveCount(0);
    await expect.soft(thumbs.nth(n - 1)).toHaveAttribute("aria-current", "page");
    if (await menu.count()) await page.keyboard.press("Escape");
  }
  // Nhấn giữ ảnh nhỏ (menu ngữ cảnh tại chỗ ngón tay) cũng mở menu phía trên dải. `dispatchEvent` của Playwright tạo
  // `Event` thường cho "contextmenu" (không có toạ độ) nên tự tạo `MouseEvent` như trình duyệt gửi khi nhấn giữ.
  await thumbs.nth(1).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, ...at }));
  });
  await expect(page.getByRole("menu", { name: "Ảnh 2", exact: true })).toHaveCount(1);
  expect(await menuClear(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(await files()).toEqual(initial);
  expect(pageErrors).toEqual([]);
});

test("phone: double-tapping the old spot of a page thumbnail right of the open one opens that page without its ⋯ menu; the ⋯ menu opens above the strip", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  /** Mọi request ghi lên trang (ẩn / khôi phục, lưu sửa) hoặc dịch / quét lại trang. */
  const writes: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() !== "GET" && /^\/api\/pages\/|\/(translate|rescan)$/.test(path))
      writes.push(`${r.method()} ${path}`);
  });
  await login(page);
  const chapterId = await apiReadyChapter(page, "8213", { pagesPerSource: 3 });
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
  const strip = pageThumbs(page);
  const thumbs = strip.locator(".cw-thumb");
  const menu = page.getByRole("menu");
  await expect(thumbs).toHaveCount(3);
  await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
  const r = await thumbs.nth(1).boundingBox();
  if (!r) throw new Error("no page thumbnail");
  const at = { x: r.x + r.width / 2, y: r.y + r.height / 2 };

  for (const gaps of [[120], [120, 120], [450, 450]]) {
    await page.touchscreen.tap(at.x, at.y);
    for (const gap of gaps) {
      await page.waitForTimeout(gap);
      await page.touchscreen.tap(at.x, at.y);
    }
    const what = `chạm ${gaps.length + 1} lần vào chỗ cũ của trang 2, cách ${gaps.join(" / ")}ms`;
    await expect.soft(thumbs.nth(1), what).toHaveAttribute("aria-current", "page");
    expect.soft(await hitAt(page, at), what).toBe("Thao tác trang 2");
    if (gaps.every((g) => g < 200)) await expect.soft(menu, what).toHaveCount(0);
    if (await menu.count()) {
      expect.soft(await menuClear(page), what).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
    }
    await thumbs.nth(0).tap();
    await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
  }
  expect(writes).toEqual([]);

  const more = strip.getByRole("button", { name: "Thao tác trang 1", exact: true });
  await settle(page);
  await more.tap();
  await expect(page.getByRole("menu", { name: "Trang 1" })).toHaveCount(1);
  expect(await menuClear(page)).toEqual([]);
  await expectPhoneFits(page);
  await more.tap();
  await expect(menu).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(pageErrors).toEqual([]);
});

/**
 * Chạm 4 lần, cách 450ms, vào cùng một chỗ trên dải (chỗ cũ của ảnh nhỏ bên phải ảnh đang mở): lần 1 mở ảnh đó và ⋯ hiện
 * đúng chỗ ngón tay, các lần sau rơi vào ⋯ (mở / đóng menu). Sau mỗi lần chạm, dưới ngón tay vẫn là ⋯ chứ không phải mục
 * menu, và menu (khi mở) không đè dải. Trả số lần thấy menu mở.
 */
async function tapSameSpot(page: Page, at: Pt, act: string) {
  const menu = page.getByRole("menu");
  let opened = 0;
  for (let i = 1; i <= 4; i++) {
    await page.touchscreen.tap(at.x, at.y);
    // Chờ màn vẽ xong lần chạm rồi mới đo; tổng khoảng cách giữa hai lần chạm vẫn là 450ms.
    await page.waitForTimeout(100);
    const what = `lần chạm thứ ${i}`;
    expect.soft(await hitAt(page, at), what).toBe(act);
    if (await menu.count()) {
      opened++;
      expect.soft(await menuClear(page), what).toEqual([]);
    }
    if (i < 4) await page.waitForTimeout(350);
  }
  if (await menu.count()) await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  return opened;
}

/** Sửa tay mọi trang của chương qua API (bản dịch vùng đầu khác bản AI) → menu trang thêm "Bỏ chỉnh sửa tay". */
async function editEveryPage(page: Page, chapterId: string) {
  const { pages } = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as {
    pages: { id: string }[];
  };
  expect(pages.length).toBeGreaterThan(0);
  expect((await page.request.post(`/api/chapters/${chapterId}/lock`, { headers })).ok()).toBe(true);
  for (const { id } of pages) {
    const detail = (await (await page.request.get(`/api/pages/${id}`)).json()) as {
      version: number;
      state: { regions: { translation: string }[] } | null;
    };
    const [first, ...rest] = detail.state?.regions ?? [];
    if (!detail.state || !first) throw new Error(`page ${id} has no region`);
    const put = await page.request.put(`/api/pages/${id}/state`, {
      headers: { ...headers, "if-match": `"${detail.version}"` },
      data: { state: { ...detail.state, regions: [{ ...first, translation: "Sửa tay" }, ...rest] } },
    });
    expect(put.ok()).toBe(true);
  }
  expect((await page.request.delete(`/api/chapters/${chapterId}/lock`, { headers })).ok()).toBe(true);
}

// Điện thoại xoay ngang thấp: phía trên dải ảnh nhỏ không đủ chỗ cho cả menu ⋯ (menu ảnh gốc 5 mục, menu trang đã sửa tay
// 4 mục). Menu phải thấp lại và cuộn bên trong, không bao giờ đè dải hay ⋯.
for (const [i, vp] of [
  { width: 667, height: 320 },
  { width: 640, height: 300 },
].entries()) {
  const size = `${vp.width}×${vp.height}`;

  test(`phone landscape ${size}: the source ⋯ menu stays above the strip and scrolls; tapping ⋯ again or one spot 4 times never deletes or reorders an image`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.setViewportSize(vp);
    await login(page);
    const chapterId = await draftChapter(page, `822${i + 1}`, 5);
    const initial = await sourceFiles(page, chapterId);
    await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
    await expect(page.getByRole("button", { name: "Dịch chương", exact: true })).toBeEnabled({ timeout: 30_000 });
    const writes = trackWrites(page);
    const cdp = await page.context().newCDPSession(page);
    const sources = page.getByRole("complementary", { name: "Danh sách ảnh gốc" });
    const thumbs = sources.locator(".cw-thumb");
    const menu = page.getByRole("menu");
    await expect(thumbs).toHaveCount(5);
    await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
    const third = await centerOf(thumbs.nth(2));
    const more = sources.getByRole("button", { name: "Thao tác ảnh 1", exact: true });
    const moreAt = await centerOf(more);

    // Mở ⋯ rồi chạm ⋯ lần nữa để đóng: dưới ngón tay vẫn là ⋯ (không phải "Xoá ảnh 1"), menu đóng, không ghi gì.
    await settle(page);
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(1);
    expect(await menuClear(page)).toEqual([]);
    expect(await hitAt(page, moreAt)).toBe("Thao tác ảnh 1");
    await shot(page, `phone-landscape-${vp.width}x${vp.height}-source-menu`);
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(0);
    await expect(more).toHaveAttribute("aria-expanded", "false");
    expect(writes).toEqual([]);

    // Mở lại: vuốt trong menu tới mục cuối, rồi chạm ⋯ đóng.
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(1);
    expect(await scrollMenuToLast(page, cdp)).toBe("Xoá ảnh 1");
    expect(await hitAt(page, moreAt)).toBe("Thao tác ảnh 1");
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(0);
    expect(writes).toEqual([]);

    // Chạm 4 lần cách 450ms vào chỗ cũ của ảnh 3: mở ảnh 3, rồi chỉ mở / đóng menu của nó.
    expect(await tapSameSpot(page, third, "Thao tác ảnh 3")).toBeGreaterThan(0);
    await expect(thumbs.nth(2)).toHaveAttribute("aria-current", "page");
    expect(writes).toEqual([]);
    expect(await sourceFiles(page, chapterId)).toEqual(initial);
    expect(pageErrors).toEqual([]);
  });

  test(`phone landscape ${size}: the page ⋯ menu stays above the strip and scrolls; tapping ⋯ again or one spot 4 times never hides, rescans or retranslates a page`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.setViewportSize(vp);
    await login(page);
    const chapterId = await apiReadyChapter(page, `823${i + 1}`, { pagesPerSource: 3 });
    await editEveryPage(page, chapterId);
    await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
    await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
    const writes = trackWrites(page);
    const cdp = await page.context().newCDPSession(page);
    const strip = pageThumbs(page);
    const thumbs = strip.locator(".cw-thumb");
    const menu = page.getByRole("menu");
    await expect(thumbs).toHaveCount(3);
    await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
    const second = await centerOf(thumbs.nth(1));
    const more = strip.getByRole("button", { name: "Thao tác trang 1", exact: true });
    const moreAt = await centerOf(more);

    await settle(page);
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(page.getByRole("menu", { name: "Trang 1" })).toHaveCount(1);
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Dịch lại trang 1",
      "Quét lại trang 1",
      "Bỏ chỉnh sửa tay trang 1",
      "Ẩn trang 1",
    ]);
    expect(await menuClear(page)).toEqual([]);
    expect(await hitAt(page, moreAt)).toBe("Thao tác trang 1");
    await shot(page, `phone-landscape-${vp.width}x${vp.height}-page-menu`);
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(0);
    await expect(more).toHaveAttribute("aria-expanded", "false");
    expect(writes).toEqual([]);

    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(1);
    expect(await scrollMenuToLast(page, cdp)).toBe("Ẩn trang 1");
    expect(await hitAt(page, moreAt)).toBe("Thao tác trang 1");
    await page.touchscreen.tap(moreAt.x, moreAt.y);
    await expect(menu).toHaveCount(0);
    expect(writes).toEqual([]);

    expect(await tapSameSpot(page, second, "Thao tác trang 2")).toBeGreaterThan(0);
    await expect(thumbs.nth(1)).toHaveAttribute("aria-current", "page");
    expect(writes).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

// Quét chiều cao điện thoại xoay ngang ở bề ngang 667: menu ⋯ của dải phải cuộn thì mục cuối còn thấy luôn bị cắt khoảng
// một nửa. Cắt đúng ranh giới hai mục thì menu trông như đã đủ mục: "Xoá ảnh n" / "Ẩn trang n" khuất mà không có dấu hiệu
// nào để biết phải cuộn.
test("phone landscape 667 wide, heights 270–392: a ⋯ menu that scrolls always shows its last visible item cut about in half, never whole or hidden, and never covers the strip", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.setViewportSize({ width: 667, height: 392 });
  await login(page);
  const draft = await draftChapter(page, "8241", 5);
  const ready = await apiReadyChapter(page, "8242", { pagesPerSource: 3 });
  await editEveryPage(page, ready);
  const writes = trackWrites(page);
  const menu = page.getByRole("menu");
  const bad: string[] = [];
  for (const [url, strip, name] of [
    [
      `/s/${state.seriesId}/c/${draft}`,
      page.getByRole("complementary", { name: "Danh sách ảnh gốc" }),
      "Thao tác ảnh 1",
    ],
    [`/s/${state.seriesId}/c/${ready}`, pageThumbs(page), "Thao tác trang 1"],
  ] as const) {
    await page.setViewportSize({ width: 667, height: 392 });
    await page.goto(url);
    const more = strip.getByRole("button", { name, exact: true });
    await expect(more).toBeVisible({ timeout: 30_000 });
    let scrolls = 0;
    for (let h = 270; h <= 392; h += 4) {
      await page.setViewportSize({ width: 667, height: h });
      await settle(page);
      const at = await centerOf(more);
      await page.touchscreen.tap(at.x, at.y);
      await expect(menu, `${name} ${h}: menu mở`).toHaveCount(1);
      for (const b of await menuClear(page)) bad.push(`${name} ${h}: ${b}`);
      const under = await hitAt(page, at);
      if (under !== name) bad.push(`${name} ${h}: dưới tâm ⋯ là "${under}"`);
      const peek = await menuPeek(page);
      if (peek) {
        scrolls++;
        if (peek.seen < 0.25 || peek.seen > 0.75)
          bad.push(`${name} ${h}: mục cuối còn thấy "${peek.label}" hiện ${Math.round(peek.seen * 100)}%`);
        if (!peek.focusWhole) bad.push(`${name} ${h}: mục đang focus không hiện trọn`);
        for (const s of peek.small) bad.push(`${name} ${h}: mục thấp hơn 44px: ${s}`);
      }
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
    }
    // Quét phải có đủ các mức menu bị giới hạn chiều cao, không thì kiểm trên không có gì để kiểm.
    expect(scrolls, `${name}: số mức chiều cao mà menu cuộn bên trong`).toBeGreaterThanOrEqual(10);
  }
  expect(bad).toEqual([]);
  expect(writes).toEqual([]);
  expect(pageErrors).toEqual([]);
});

/** Chương đã dịch (1 trang 720×1000) + 1 khối to vẽ bằng công cụ Chữ, đã lưu, không chọn gì. */
async function readyWithBlock(page: Page, number: string, finger: ReturnType<typeof touch>) {
  await login(page);
  const chapterId = await apiReadyChapter(page, number);
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
  await railButton(page, "text").tap();
  await expect(toolBar(page, "Thêm chữ")).toBeVisible();
  await finger.drag(await screenAt(page, 100, 250), await screenAt(page, 600, 500));
  const edit = page.getByRole("textbox", { name: "Sửa chữ", exact: true });
  await edit.fill("Khối to");
  const frame = await page.locator(".ed-canvas").boundingBox();
  if (!frame) throw new Error("no canvas");
  await page.touchscreen.tap(frame.x + 8, frame.y + 8);
  await expect(edit).toHaveCount(0);
  await expect.poll(async () => (await editorState(page)).save, { timeout: 10_000 }).toBe("saved");
  const st = await editorState(page);
  const box = st.boxes.find((b) => b.text === "Khối to");
  if (!box) throw new Error("box not created");
  expect(st.selection).toBeNull();
  return { box, chapterId };
}

/** Hai ngón: A chạm (và di `preMove` nếu có), rồi B chạm; cả hai di xa nhau thêm `spread` px mỗi ngón theo trục A→B. */
async function pinchFrom(cdp: CDPSession, a0: Pt, b: Pt, spread: number, preMove?: Pt) {
  const send = (type: "touchStart" | "touchMove" | "touchEnd", pts: Pt[]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pts.map((p, id) => ({ x: Math.round(p.x), y: Math.round(p.y), id })),
    });
  await send("touchStart", [a0]);
  const a = preMove ? { x: a0.x + preMove.x, y: a0.y + preMove.y } : a0;
  if (preMove) await send("touchMove", [a]);
  await send("touchStart", [a, b]);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const d = (spread * i) / steps;
    await send("touchMove", [
      { x: a.x - u.x * d, y: a.y - u.y * d },
      { x: b.x + u.x * d, y: b.y + u.y * d },
    ]);
  }
  await send("touchEnd", []);
  const r = (p: Pt) => ({ x: Math.round(p.x), y: Math.round(p.y) });
  const [ra, rb] = [r(a), r(b)];
  const d0 = Math.hypot(rb.x - ra.x, rb.y - ra.y);
  const end = (p: Pt, k: number) => r({ x: p.x + k * u.x * spread, y: p.y + k * u.y * spread });
  const [ea, eb] = [end(a, -1), end(b, 1)];
  return Math.hypot(eb.x - ea.x, eb.y - ea.y) / d0;
}

test("phone: pinching with a finger on a block zooms the canvas and never moves, resizes or saves the block", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  const finger = touch(cdp);
  const { box, chapterId } = await readyWithBlock(page, "8301", finger);
  const zoom = page.locator(".cw-pager .cw-zoom-btn");
  const fitAgain = async () => {
    for (let i = 0; i < 3 && (await zoom.getAttribute("data-fit")) !== "true"; i++) await zoom.tap();
    await expect(zoom).toHaveAttribute("data-fit", "true");
  };
  const at = (b: Box, fx: number, fy: number) => screenAt(page, b.x + b.w * fx, b.y + b.h * fy);

  // Ngón A đứng yên giữa khối, ngón B ngoài khối; A đã di 6px (khối đã thành "đang kéo") rồi B mới chạm; cả hai ngón
  // trên khối.
  for (const variant of ["still", "moved-first", "both-on-block"] as const) {
    const before = await editorState(page);
    const c = await at(box, 0.5, 0.5);
    const [a, b] =
      variant === "both-on-block" ? [await at(box, 0.5, 0.3), await at(box, 0.5, 0.7)] : [c, { x: c.x, y: c.y + 160 }];
    const ratio = await pinchFrom(cdp, a, b, 60, variant === "moved-first" ? { x: 0, y: -6 } : undefined);
    const after = await editorState(page);
    const moved = after.boxes.find((x) => x.id === box.id) as Box;
    expect(after.view.scale, variant).toBeCloseTo(before.view.scale * ratio, 2);
    expect({ x: moved.x, y: moved.y, w: moved.w, h: moved.h }, variant).toEqual({
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
    });
    expect(after.past, variant).toBe(before.past);
    expect(after.selection, variant).toBeNull();
    // Cử chỉ hai ngón không mở tấm trượt (đợi quá cửa sổ chạm đúp).
    await page.waitForTimeout(700);
    await expect(blockPanel(page), variant).toBeHidden();
    await fitAgain();
  }

  // Khối đang chọn (tấm trượt mở): ngón A đang kéo tay nắm góc rồi B chạm trong khối; A giữa khối rồi B chạm tay nắm góc.
  // Không đổi cỡ, khối vẫn đang chọn, tấm trượt vẫn mở.
  const c = await at(box, 0.5, 0.5);
  await page.touchscreen.tap(c.x, c.y);
  await expect(blockPanel(page)).toBeVisible();
  await page.waitForTimeout(400);
  for (const variant of ["finger-on-anchor", "second-finger-on-anchor"] as const) {
    const before = await editorState(page);
    const corner = await at(box, 1, 1);
    const inside = await at(box, 0.3, 0.5);
    const ratio =
      variant === "finger-on-anchor"
        ? await pinchFrom(cdp, corner, inside, 40, { x: 8, y: 8 })
        : await pinchFrom(cdp, inside, corner, 40);
    const after = await editorState(page);
    const kept = after.boxes.find((x) => x.id === box.id) as Box;
    expect(after.view.scale, variant).toBeCloseTo(before.view.scale * ratio, 2);
    expect({ x: kept.x, y: kept.y, w: kept.w, h: kept.h }, variant).toEqual({ x: box.x, y: box.y, w: box.w, h: box.h });
    expect(after.past, variant).toBe(before.past);
    expect(after.selection, variant).toBe(box.id);
    await expect(blockPanel(page), variant).toBeVisible();
    await fitAgain();
    await page.waitForTimeout(300);
  }

  // Không có gì được tự lưu: bản trên server giữ nguyên khung khối (quá thời gian chờ tự lưu).
  await page.waitForTimeout(2_500);
  expect((await editorState(page)).save).toBe("saved");
  const progress = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as {
    pages: { id: string; ord: number }[];
  };
  const pageId = progress.pages.find((p) => p.ord === 0)?.id ?? "";
  const server = await savedBox(page, pageId, box.id);
  expect(server && { x: server.x, y: server.y, w: server.w, h: server.h }).toEqual({
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
  });
  expect(pageErrors).toEqual([]);
});

test("phone: tap a block then drag it right away — the sheet opens only after the finger lifts, the block follows the finger", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const cdp = await page.context().newCDPSession(page);
  const finger = touch(cdp);
  const { box } = await readyWithBlock(page, "8302", finger);
  const { view } = await editorState(page);
  const c = await screenAt(page, box.x + box.w / 2, box.y + box.h / 2);
  await page.touchscreen.tap(c.x, c.y);
  await page.waitForTimeout(150);
  // Kéo chính khối đó xuống 80px trong ~700ms: hết cửa sổ chạm đúp giữa lúc kéo.
  const send = (type: "touchStart" | "touchMove" | "touchEnd", pts: Pt[]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pts.map((p, id) => ({ x: Math.round(p.x), y: Math.round(p.y), id })),
    });
  const sheetOpen = () => page.evaluate(() => document.querySelector(".cw")?.hasAttribute("data-sheet") ?? false);
  const opened: boolean[] = [];
  await send("touchStart", [c]);
  for (let i = 1; i <= 14; i++) {
    await send("touchMove", [{ x: c.x, y: c.y + (80 * i) / 14 }]);
    await page.waitForTimeout(50);
    opened.push(await sheetOpen());
  }
  await send("touchEnd", []);
  expect(opened.filter(Boolean)).toEqual([]);
  await expect(blockPanel(page)).toBeVisible();
  const moved = (await editorState(page)).boxes.find((x) => x.id === box.id) as Box;
  expect(moved.x).toBeCloseTo(box.x, 0);
  expect(Math.abs(moved.y - box.y - Math.round(80) / view.scale)).toBeLessThan(2);
});

test("phone: a third finger is ignored, lifting one of the pinching fingers keeps pinching with the new pair without a jump", async ({
  page,
}) => {
  await login(page);
  const chapterId = await apiReadyChapter(page, "8303");
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
  // CDP chỉ nhấc được mọi ngón cùng lúc (sau `touchEnd`, ngón còn lại không di được nữa): gửi thẳng PointerEvent chạm vào
  // lớp Konva — đúng đường canvas đọc ngón tay.
  const ptr = (type: "pointerdown" | "pointermove" | "pointerup", id: number, p: Pt) =>
    page.evaluate(
      ({ type, id, p }) => {
        document.querySelector(".ed-canvas .konvajs-content")?.dispatchEvent(
          new PointerEvent(type, {
            pointerId: id,
            pointerType: "touch",
            isPrimary: id === 1,
            clientX: p.x,
            clientY: p.y,
            button: type === "pointermove" ? -1 : 0,
            buttons: type === "pointerup" ? 0 : 1,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      { type, id, p },
    );
  const f = await page.locator(".ed-canvas").boundingBox();
  if (!f) throw new Error("no canvas");
  const a = { x: Math.round(f.x + f.width / 2), y: Math.round(f.y + f.height * 0.3) };
  const b = { x: a.x, y: a.y + 160 };
  const c = { x: b.x + 60, y: b.y + 20 };
  const fit = (await editorState(page)).view;
  await ptr("pointerdown", 1, a);
  await ptr("pointerdown", 2, b);
  const b1 = { x: b.x, y: b.y + 20 };
  await ptr("pointermove", 2, b1);
  expect((await editorState(page)).view.scale).toBeCloseTo((fit.scale * 180) / 160, 3);
  // Ngón thứ ba chạm: bị bỏ qua, khung nhìn không đổi.
  await ptr("pointerdown", 3, c);
  const s0 = (await editorState(page)).view;
  expect(s0.scale).toBeCloseTo((fit.scale * 180) / 160, 3);
  // Nhấc A (ngón tạo mốc chụm): chụm tiếp theo cặp B–C (cách 60px) — B nhích 3px về phía C chỉ đổi zoom theo tỉ lệ B–C,
  // khung nhìn không nhảy.
  await ptr("pointerup", 1, a);
  await ptr("pointermove", 2, { x: b1.x + 3, y: b1.y });
  const s1 = (await editorState(page)).view;
  await ptr("pointerup", 2, { x: b1.x + 3, y: b1.y });
  await ptr("pointerup", 3, c);
  expect(s1.scale).toBeCloseTo((s0.scale * 57) / 60, 3);
  expect(Math.abs(s1.x - s0.x) + Math.abs(s1.y - s0.y)).toBeLessThan(20);
});

test("phone: a sheet closed in the middle of a drag keeps its slide-back animation the next time it opens", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  const { box: b } = await readyWithBlock(page, "8304", touch(cdp));
  const send = (type: "touchStart" | "touchMove" | "touchEnd", pts: Pt[]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pts.map((p, id) => ({ x: Math.round(p.x), y: Math.round(p.y), id })),
    });
  const open = async () => {
    const at = await screenAt(page, b.x + b.w / 2, b.y + b.h / 2);
    await page.touchscreen.tap(at.x, at.y);
    await expect(blockPanel(page)).toBeVisible();
    await blockPanel(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  };
  await open();
  // Kéo đầu tấm trượt xuống một đoạn ngắn, đang giữ ngón thì Esc (bỏ chọn khối → tấm trượt thu), rồi nhấc ngón.
  const head = await blockPanel(page).locator(".cw-panel-head").boundingBox();
  if (!head) throw new Error("no sheet head");
  const from = { x: head.x + 60, y: head.y + 10 };
  await send("touchStart", [from]);
  for (let i = 1; i <= 4; i++) await send("touchMove", [{ x: from.x, y: from.y + 8 * i }]);
  await page.keyboard.press("Escape");
  await expect(blockPanel(page)).toBeHidden();
  await send("touchEnd", []);
  await open();
  expect(
    await blockPanel(page).evaluate((el) => ({
      inline: el.style.transition,
      transform: el.style.transform,
      computed: getComputedStyle(el).transitionDuration,
    })),
  ).toEqual({ inline: "", transform: "", computed: "0.18s" });
});

test("rail tooltips show for any pointer that can hover, not only the primary one (touch laptops with a mouse)", async ({
  page,
}) => {
  // Chrome không giả lập được máy báo con trỏ chính là ngón tay mà vẫn có chuột (`hover: none` + `any-hover: hover`):
  // kiểm điều kiện media của quy tắc hiện tooltip khi rê chuột. Màn chỉ có cảm ứng (`any-hover: none`) vẫn không hiện —
  // test tablet bên dưới; desktop có chuột như trước — rail-text-export.spec.ts.
  await login(page);
  const chapterId = await apiReadyChapter(page, "8305");
  await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
  await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
  const media = await page.evaluate(() => {
    const out: string[] = [];
    const walk = (rules: CSSRuleList, cond: string | null) => {
      for (const r of rules) {
        if (r instanceof CSSMediaRule) walk(r.cssRules, r.conditionText);
        else if (r instanceof CSSStyleRule && r.selectorText === ".cw-toolbtn:hover .cw-tip") out.push(cond ?? "");
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules, null);
    return out;
  });
  expect(media).toEqual(["(any-hover: hover)"]);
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

/** Hộp menu đang mở so với nút mở nó và cột trang (tablet): chỗ sai, rỗng = đạt. */
const columnMenuClear = (page: Page) =>
  page.evaluate(() => {
    const menu = document.querySelector(".cw-ctx-menu")?.getBoundingClientRect();
    const column = document.querySelector(".cw-thumbs")?.getBoundingClientRect();
    if (!menu || !column) return [`menu: ${!!menu}, cột trang: ${!!column}`];
    const bad: string[] = [];
    const hits = (r: DOMRect) =>
      r.left < menu.right && menu.left < r.right && r.top < menu.bottom && menu.top < r.bottom;
    for (const act of document.querySelectorAll(".cw-thumb-act"))
      if (hits(act.getBoundingClientRect())) bad.push(`menu che ${act.getAttribute("aria-label")}`);
    if (hits(column)) bad.push("menu che cột trang");
    if (menu.top < 0 || menu.left < 0 || menu.bottom > innerHeight || menu.right > innerWidth)
      bad.push("menu lọt ra ngoài màn");
    return bad;
  });

/** Bề ngang × cao của mọi phần tử khớp `sel`. */
const sizes = (page: Page, sel: string) =>
  page
    .locator(sel)
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })));

// Điện thoại lớn xoay ngang rộng ≥ 768px dùng bố cục tablet (cột trang dọc bên phải) nhưng vẫn bấm bằng ngón tay; tablet
// lớn xoay ngang dùng bố cục máy tính. Đủ trang để trang cuối nằm sát đáy màn.
for (const [i, vp] of [
  { width: 932, height: 430, pages: 5 },
  { width: 844, height: 390, pages: 5 },
  { width: 1366, height: 1024, pages: 14 },
].entries()) {
  const { pages, ...viewport } = vp;
  const size = `${vp.width}×${vp.height}`;

  test(`touch wide layout ${size}: the last page's ⋯ menu never covers ⋯; tapping ⋯ again only closes it and never writes`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.setViewportSize(viewport);
    await login(page);
    const chapterId = await apiReadyChapter(page, `825${i + 1}`, { pagesPerSource: pages });
    await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
    await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
    const strip = pageThumbs(page);
    const thumbs = strip.locator(".cw-thumb");
    const menu = page.getByRole("menu");
    await expect(thumbs).toHaveCount(pages);
    await thumbs.nth(pages - 1).tap();
    await expect(thumbs.nth(pages - 1)).toHaveAttribute("aria-current", "page");
    const more = strip.getByRole("button", { name: `Thao tác trang ${pages}`, exact: true });
    await more.scrollIntoViewIfNeeded();
    await settle(page);
    const writes = trackWrites(page);
    const at = await centerOf(more);

    await page.touchscreen.tap(at.x, at.y);
    await expect(page.getByRole("menu", { name: `Trang ${pages}` })).toHaveCount(1);
    await shot(page, `touch-${vp.width}x${vp.height}-page-menu`);
    expect.soft(await columnMenuClear(page)).toEqual([]);
    expect.soft(await hitAt(page, at)).toBe(`Thao tác trang ${pages}`);
    for (const s of await sizes(page, ".cw-ctx-menu > button")) expect.soft(s.h).toBeGreaterThanOrEqual(44);
    for (const s of await sizes(page, ".cw-thumb-act, .cw-more")) {
      expect.soft(s.h).toBeGreaterThanOrEqual(44);
      expect.soft(s.w).toBeGreaterThanOrEqual(44);
    }
    await page.touchscreen.tap(at.x, at.y);
    await expect.soft(menu).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(writes).toEqual([]);

    // ⋯ to 44px không phủ ảnh nhỏ nào, thanh trên không tràn.
    expect(await thumbHits(page)).toEqual({ bad: [], thumbs: pages, acts: [`Thao tác trang ${pages}`] });
    await expectFits(page);

    // Chạm nhanh nhiều lần vào một ảnh nhỏ phía trên / phía dưới trang đang mở: ⋯ vừa hiện dưới ngón tay không mở menu.
    for (const [from, n] of [
      [pages, pages - 1],
      [1, 2],
    ] as const) {
      await thumbs.nth(from - 1).tap();
      await expect(thumbs.nth(from - 1)).toHaveAttribute("aria-current", "page");
      await thumbs.nth(n - 1).scrollIntoViewIfNeeded();
      const spot = await centerOf(thumbs.nth(n - 1));
      for (let k = 0; k < 3; k++) {
        await page.touchscreen.tap(spot.x, spot.y);
        await page.waitForTimeout(80);
      }
      await expect(menu, `chạm nhanh trang ${n}`).toHaveCount(0);
    }
    // Nhấn giữ ảnh nhỏ cuối cột (menu ngữ cảnh tại chỗ ngón tay): menu cũng nằm ngoài cột.
    await thumbs.nth(pages - 1).evaluate((el) => {
      el.scrollIntoView({ block: "nearest" });
      const r = el.getBoundingClientRect();
      const p = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, ...p }));
    });
    await expect(page.getByRole("menu", { name: `Trang ${pages}` })).toHaveCount(1);
    expect(await columnMenuClear(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    // Bề ngang hẹp nhất của bố cục tablet: thanh trên có ⋯ 44px vẫn đủ chỗ.
    await page.setViewportSize({ width: 768, height: 1024 });
    await expectFits(page);
    expect(writes).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test.describe("mouse at the tablet width", () => {
  test.use({ viewport: { width: 932, height: 430 }, isMobile: false, hasTouch: false });
  test("mouse at 932×430: the page ⋯ and its menu keep their compact size and open right below ⋯", async ({ page }) => {
    await login(page);
    const chapterId = await apiReadyChapter(page, "8259", { pagesPerSource: 5 });
    await page.goto(`/s/${state.seriesId}/c/${chapterId}`);
    await expect(page.locator(".ed-canvas canvas").first()).toBeVisible();
    const more = pageThumbs(page).getByRole("button", { name: "Thao tác trang 1", exact: true });
    await more.click();
    await expect(page.getByRole("menu", { name: "Trang 1" })).toHaveCount(1);
    expect(await sizes(page, ".cw-thumb-act")).toEqual([{ w: 24, h: 24 }]);
    for (const s of await sizes(page, ".cw-ctx-menu > button")) expect(s.h).toBe(32);
    const btn = await more.boundingBox();
    const box = await page.getByRole("menu").boundingBox();
    if (!btn || !box) throw new Error("no box");
    expect(box.y).toBeCloseTo(btn.y + btn.height + 4, 0);
    expect(box.x + box.width).toBeCloseTo(932 - 8, 0);
  });
});
