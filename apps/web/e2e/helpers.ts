/** Dùng chung cho các spec: state seed (global-setup) + đăng nhập (dev auto-login hoặc form) rồi chờ home `/`. */
import { readFileSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";
import { type E2EState, fileUrl, STATE_FILE, WEB_URL } from "./env.ts";
import { type FakeWorkerOptions, PNG_1PX, runFakeWorker } from "./fake-worker.ts";

export const state = JSON.parse(readFileSync(STATE_FILE, "utf8")) as E2EState;

async function expectHome(page: Page) {
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("region", { name: "Series", exact: true })).toBeVisible();
}

/** API e2e bật dev auto-login cho owner seed → mở `/` là vào thẳng home. */
export async function login(page: Page) {
  await page.goto("/");
  await expectHome(page);
}

/** Đăng nhập bằng form `/login` (giữ 1 đường kiểm form không bị auto-login che). */
export async function loginWithForm(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(state.email);
  await page.getByLabel("Mật khẩu").fill(state.password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expectHome(page);
}

/** Chương xong bước 1 (`prepared`) → bấm bước 2 "Dịch" qua API để worker giả dịch tiếp. */
export async function translateIfPrepared(page: Page, chapterId: string, status: string) {
  if (status !== "prepared") return;
  const r = await page.request.post(`/api/chapters/${chapterId}/translate-prepared`, {
    headers: { origin: WEB_URL },
  });
  expect(r.status()).toBe(202);
}

/**
 * Chương 1 ảnh nguồn tạo + upload + bước 1 (commit) qua API rồi chạy worker giả (+ bước 2) tới khi mọi page "ready".
 * Mặc định vào series seed; truyền `seriesId` để tạo trong series riêng của spec.
 */
export async function apiReadyChapter(
  page: Page,
  number: string,
  opts: FakeWorkerOptions = {},
  seriesId: string = state.seriesId,
) {
  const chapterId = await apiCommitChapter(page, number, seriesId);
  await runUntilReady(page, chapterId, opts);
  return chapterId;
}

/** Tạo + upload + commit chương 1 ảnh qua API (chương "ingesting", chưa có worker nào nhận). Trả id chương. */
export async function apiCommitChapter(page: Page, number: string, seriesId: string = state.seriesId) {
  const headers = { origin: WEB_URL };
  const created = await page.request.post(`/api/chapters`, {
    headers,
    data: {
      series_id: seriesId,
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
  expect((await page.request.post(`/api/chapters/${chapter.id}/commit`, { headers, data: {} })).status()).toBe(202);
  return chapter.id;
}

/** Tạo series riêng cho một test (không phụ thuộc series / chương của spec khác). Trả id series. */
export async function apiCreateSeries(page: Page, title: string) {
  const r = await page.request.post(`/api/series`, { headers: { origin: WEB_URL }, data: { title } });
  expect(r.status()).toBe(201);
  return ((await r.json()) as { id: string }).id;
}

/** Server đã nhận lệnh chạy: chương rời nháp, sang bước cắt trang (kể cả khi job còn xếp hàng chờ worker). */
export async function expectIngesting(page: Page, chapterId: string) {
  const p = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as {
    chapter: { status: string };
  };
  expect(p.chapter.status).toBe("ingesting");
}

/** Chạy worker giả (+ bước 2) tới khi mọi page của chương đã commit là "ready". */
export async function runUntilReady(page: Page, chapterId: string, opts: FakeWorkerOptions = {}) {
  let ready = false;
  let stop = false;
  const worker = runFakeWorker(state.token, () => stop, 30_000, opts);
  const deadline = Date.now() + 30_000;
  while (!ready && Date.now() < deadline) {
    const p = (await (await page.request.get(`/api/chapters/${chapterId}/progress`)).json()) as {
      chapter: { status: string };
      pages: { status: string }[];
    };
    await translateIfPrepared(page, chapterId, p.chapter.status);
    ready = p.pages.length > 0 && p.pages.every((x) => x.status === "ready");
    if (!ready) await page.waitForTimeout(300);
  }
  stop = true;
  await worker;
  if (!ready) throw new Error("chapter not ready");
}

/**
 * Nút rail công cụ màn chương → vùng nó mở: tên của `complementary` (panel khối, Văn bản) hoặc của `toolbar` thanh
 * phụ trên canvas (Chữ, Tẩy chữ, Quét chữ). `table` / `find` / `glossary` / `proofread` là tab của panel Văn bản.
 */
const PANELS = {
  select: ["Chọn (V)", "Chọn & sửa", "complementary"],
  text: ["Chữ (T)", "Thêm chữ", "toolbar"],
  brush: ["Tẩy chữ (B)", "Tuỳ chọn Tẩy chữ", "toolbar"],
  ocr: ["Quét chữ (R)", "Quét chữ", "toolbar"],
  doc: ["Văn bản (Ctrl+F tìm)", "Văn bản", "complementary"],
} as const;
const DOC_TAB_NAME = { table: "Bản dịch", find: "Tìm / Thay", glossary: "Glossary", proofread: "Hiệu đính" } as const;
type DocTabKey = keyof typeof DOC_TAB_NAME;
type PanelKey = keyof typeof PANELS | DocTabKey;
const isDocTab = (k: PanelKey): k is DocTabKey => k in DOC_TAB_NAME;

/** Nút trên rail công cụ màn chương (tab của Văn bản dùng nút "Văn bản"). */
export const railButton = (page: Page, panel: PanelKey) =>
  page
    .getByRole("navigation", { name: "Công cụ" })
    .getByRole("button", { name: PANELS[isDocTab(panel) ? "doc" : panel][0], exact: true });

/** Panel khối (aside "Chọn & sửa"): đóng mặc định, tự mở khi chọn khối. */
export const blockPanel = (page: Page) => page.getByRole("complementary", { name: "Chọn & sửa", exact: true });

/** Panel Văn bản (aside) và một tab của nó. */
export const docPanel = (page: Page) => page.getByRole("complementary", { name: "Văn bản", exact: true });
export const docTab = (page: Page, tab: DocTabKey) =>
  docPanel(page).getByRole("tab", { name: new RegExp(`^${DOC_TAB_NAME[tab]}`) });

/** Thanh phụ của công cụ đang dùng trên canvas. */
export const toolBar = (page: Page, name: string) => page.getByRole("toolbar", { name, exact: true });

/**
 * Mở panel / bật công cụ qua rail (đang mở thì giữ — bấm lại sẽ thu) → vùng của nó (panel hoặc thanh phụ trên canvas).
 * Với tab của Văn bản: mở panel rồi chọn tab, trả về cả panel.
 */
export async function openPanel(page: Page, panel: PanelKey) {
  const btn = railButton(page, panel);
  await expect(btn).toBeEnabled({ timeout: 15_000 });
  if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  if (isDocTab(panel)) {
    const tab = docTab(page, panel);
    await expect(tab).toBeEnabled({ timeout: 15_000 });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    return docPanel(page);
  }
  const [, name, role] = PANELS[panel];
  return page.getByRole(role, { name, exact: true });
}

/** Tab Tìm / Thay hoặc Glossary → vùng (nhóm) nội dung của tab đó. */
export async function openFind(page: Page, part: "Tìm / Thay" | "Glossary") {
  const panel = await openPanel(page, part === "Glossary" ? "glossary" : "find");
  return panel.getByRole("group", { name: part === "Glossary" ? "Áp glossary" : "Tìm / Thay", exact: true });
}

/** Cột thumbnail trang của màn chương. */
export const pageThumbs = (page: Page) => page.getByRole("complementary", { name: "Danh sách trang" });

/** Thumbnail trang `n` (tên truy cập "Trang n · <trạng thái>"). */
export const pageThumb = (page: Page, n: number) =>
  pageThumbs(page).getByRole("button", { name: new RegExp(`^Trang ${n} · `) });

/** Số thumbnail trang còn hiện (không tính trang ẩn) — cột trang không còn dòng đếm "N trang". */
export const expectVisiblePages = (page: Page, n: number) =>
  expect(pageThumbs(page).getByRole("button", { name: /^Trang \d+ · (?!Đã ẩn)/ })).toHaveCount(n);

/** Nút % trong cụm pager giữa đáy canvas (đổi Vừa khung ↔ 100%). */
export const zoomButton = (page: Page) => page.locator(".cw-pager .cw-zoom-btn");

/** Tâm phần tử trên màn. */
export const centerOf = async (el: Locator): Promise<{ x: number; y: number }> => {
  const r = await el.boundingBox();
  if (!r) throw new Error("no box");
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

/**
 * Mọi request khác GET mà trang gửi đi kể từ lúc gọi, trừ khoá sửa chương (`/lock`: giữ chỗ / gia hạn định kỳ, không
 * đổi dữ liệu chương).
 */
export const trackWrites = (page: Page) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() !== "GET" && !path.endsWith("/lock")) writes.push(`${r.method()} ${path} ${r.postData() ?? ""}`);
  });
  return writes;
};

/** Chương nháp `count` ảnh (tạo + upload qua API, chưa commit) — màn chương sẽ có nút "Dịch chương". */
export async function draftChapter(page: Page, number: string, count = 1) {
  const headers = { origin: WEB_URL };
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

/** Hộp menu đang mở so với nút mở nó và cột trang (tablet): chỗ sai, rỗng = đạt. */
export const columnMenuClear = (page: Page) =>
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
export const sizes = (page: Page, sel: string) =>
  page
    .locator(sel)
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })));
