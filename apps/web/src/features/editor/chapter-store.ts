/**
 * Dữ liệu cả chương cho màn sửa gộp (1 store/tab, reset khi đổi chương): meta page, cache state (chỉ đọc) của mọi
 * page, page đang sửa (active — cũng là page duy nhất canvas hiện). Page active được sửa qua `editorStore`; cache
 * của nó chỉ cập nhật khi rời page (từ `editorStore.base`) hoặc khi server có version mới.
 */
import type { PageState } from "@mtl/shared";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { PageStatus } from "../chapter/status.ts";
import {
  clampView,
  contentBox,
  pageStartView,
  revealBlockView,
  revealWouldMove,
  type Size,
  viewAtY,
} from "./page-layout.ts";
import { editorStore } from "./store.ts";

export type PageMeta = {
  id: string;
  ord: number;
  width: number;
  height: number;
  status: PageStatus;
  version: number;
  clean_rev: number | null;
  ai_update_available: boolean;
};

export type CachedState = {
  /** null: page chưa có state (chưa dịch) — vẽ ảnh, không có chữ. */
  state: PageState | null;
  version: number;
  ai_rev: number;
  ai_update_available: boolean;
};

/** Gốc = ảnh gốc, ẩn chữ; Dịch = ảnh sạch + chữ; Chia đôi = gốc (trái) cạnh dịch (phải) trên cùng 1 canvas. */
export type ViewMode = "original" | "translated" | "split";

export type ChapterState = {
  chapterId: string | null;
  pages: PageMeta[];
  cache: Record<string, CachedState>;
  activePageId: string | null;
  /** Kích thước khung canvas (px màn hình) — để đặt khung nhìn khi đổi page / cuộn tới khối từ ngoài canvas. */
  box: Size;
  /** Bề ngang mép trái canvas đang bị panel đè (px màn hình; 0 = không panel đè) — khung nhìn được lệch chừng đó để lộ khối sát mép trái. */
  cover: number;
  /**
   * Khung canvas co giãn theo tấm trượt / bàn phím ảo (điện thoại): mỗi lần khung nhìn bị đặt lại theo khung thì cuộn
   * lộ khối đang chọn kể cả khi không có panel đè (`cover` = 0).
   */
  followSelection: boolean;
  /** Người dùng đã tự zoom → đổi page giữ zoom; chưa → mỗi page vừa khung theo chính nó. */
  zoomed: boolean;
  viewMode: ViewMode;
  /** Đang giữ `O`: tạm xem ảnh gốc, nhả = về `viewMode`. */
  holdOriginal: boolean;
};

export type ChapterActions = {
  reset(chapterId: string | null): void;
  setPages(pages: PageMeta[]): void;
  /** Ghi state từ server; bỏ qua bản có version cũ hơn bản đang cache (VD request về muộn). */
  setStates(rows: ({ page_id: string } & CachedState)[]): void;
  setCached(pageId: string, entry: Partial<CachedState> & { version: number }): void;
  /** Đổi page active; page khác page cũ → khung nhìn về đầu page mới (vừa khung, căn giữa). */
  setActive(pageId: string | null): void;
  setBox(box: Size): void;
  setCover(cover: number): void;
  setFollowSelection(on: boolean): void;
  setZoomed(zoomed: boolean): void;
  /**
   * Khung nhìn mở trang của page active: không `scale` = "Vừa khung" (bỏ cờ đã zoom); có `scale` (VD 1 = 100%) = đầu
   * trang sát mép trên ở mức đó, đặt cờ đã zoom (đổi trang giữ mức).
   */
  fitView(scale?: number): void;
  setViewMode(mode: ViewMode): void;
  setHoldOriginal(hold: boolean): void;
};

const initial = (chapterId: string | null): ChapterState => ({
  chapterId,
  pages: [],
  cache: {},
  activePageId: null,
  box: { w: 0, h: 0 },
  cover: 0,
  followSelection: false,
  zoomed: false,
  viewMode: "translated",
  holdOriginal: false,
});

/** Chế độ đang hiển thị: giữ `O` → Gốc (chia đôi: cột phải cũng hiện gốc, bố cục giữ nguyên). */
export const effectiveMode = (s: Pick<ChapterState, "viewMode" | "holdOriginal">): ViewMode =>
  s.holdOriginal ? "original" : s.viewMode;

const samePages = (a: PageMeta[], b: PageMeta[]) =>
  a.length === b.length &&
  a.every((p, i) => {
    const q = b[i] as PageMeta;
    return (
      p.id === q.id &&
      p.height === q.height &&
      p.width === q.width &&
      p.status === q.status &&
      p.version === q.version &&
      p.clean_rev === q.clean_rev &&
      p.ai_update_available === q.ai_update_available
    );
  });

export function createChapterStore() {
  return createStore<ChapterState & ChapterActions>()((set, get) => ({
    ...initial(null),
    // `followSelection` thuộc về màn (cỡ màn hình), không thuộc chương → giữ qua lần đổi chương.
    reset: (chapterId) => set({ ...initial(chapterId), followSelection: get().followSelection }),
    setPages: (pages) => {
      if (samePages(get().pages, pages)) return;
      set({ pages });
    },
    setStates: (rows) =>
      set((s) => {
        let cache = s.cache;
        for (const { page_id, ...entry } of rows) {
          const cur = cache[page_id];
          if (cur && entry.version < cur.version) continue;
          if (
            cur &&
            entry.version === cur.version &&
            cur.ai_update_available === entry.ai_update_available &&
            cur.ai_rev === entry.ai_rev
          ) {
            continue;
          }
          if (cache === s.cache) cache = { ...s.cache };
          cache[page_id] = entry;
        }
        return cache === s.cache ? s : { cache };
      }),
    setCached: (pageId, entry) =>
      set((s) => {
        const cur = s.cache[pageId];
        if (cur && entry.version < cur.version) return s;
        const next: CachedState = {
          state: null,
          ai_rev: 0,
          ai_update_available: false,
          ...cur,
          ...entry,
        };
        return { cache: { ...s.cache, [pageId]: next } };
      }),
    setActive: (activePageId) => {
      const s = get();
      if (s.activePageId === activePageId) return;
      set({ activePageId });
      const p = s.pages.find((x) => x.id === activePageId);
      // Khung chưa đo (canvas chưa mount) → canvas tự vừa khung lần đầu.
      if (!p || s.box.w === 0) return;
      const e = editorStore.getState();
      e.setView(
        pageStartView({ w: p.width, h: p.height }, s.viewMode === "split", s.box, s.zoomed ? e.view.scale : undefined),
      );
    },
    setBox: (box) => set({ box }),
    setCover: (cover) => {
      const s = get();
      if (s.cover === cover) return;
      set({ cover });
      // Panel thu: ảnh đang lệch sang phải chừa chỗ cho nó → kẹp lại ngay thay vì giữ lệch tới lần cuộn kế.
      const p = s.pages.find((x) => x.id === s.activePageId);
      if (cover > 0 || !p || s.box.w === 0) return;
      const e = editorStore.getState();
      const c = contentBox({ w: p.width, h: p.height }, s.viewMode === "split");
      const next = clampView(e.view, c, s.box, c.x);
      if (next.x !== e.view.x || next.y !== e.view.y) e.setView(next);
    },
    setFollowSelection: (followSelection) => {
      if (get().followSelection !== followSelection) set({ followSelection });
    },
    setZoomed: (zoomed) => set({ zoomed }),
    fitView: (scale) => {
      const s = get();
      const p = s.pages.find((x) => x.id === s.activePageId);
      if (!p || s.box.w === 0) return;
      editorStore.getState().setView(pageStartView({ w: p.width, h: p.height }, s.viewMode === "split", s.box, scale));
      set({ zoomed: scale !== undefined });
      revealSelection();
    },
    setViewMode: (viewMode) => set({ viewMode }),
    setHoldOriginal: (holdOriginal) => {
      if (get().holdOriginal !== holdOriginal) set({ holdOriginal });
    },
  }));
}

export type ChapterStore = ReturnType<typeof createChapterStore>;

/** Store dùng chung của màn chương (1 màn mỗi tab). */
export const chapterStore = createChapterStore();

// `editorStore.showOriginal` giữ cho tương thích: suy ra từ chế độ xem của màn chương.
chapterStore.subscribe((s) => {
  const v = effectiveMode(s) === "original";
  if (editorStore.getState().showOriginal !== v) editorStore.getState().setShowOriginal(v);
});

export function useChapterStore<T>(selector: (s: ChapterState & ChapterActions) => T): T {
  return useStore(chapterStore, selector);
}

/** Cuộn canvas tới khối (toạ độ page active) chỉ khi khối đang nằm ngoài khung nhìn theo chiều dọc. */
export function revealRect(pageId: string, rect: { y: number; h: number }, margin = 80) {
  const s = chapterStore.getState();
  const p = s.pages.find((x) => x.id === pageId);
  if (!p || s.activePageId !== pageId) return;
  const e = editorStore.getState();
  const vTop = -e.view.y / e.view.scale;
  const vBottom = vTop + s.box.h / e.view.scale;
  if (s.box.h > 0 && rect.y >= vTop && rect.y + rect.h <= vBottom) return;
  const v = viewAtY(e.view, rect.y);
  const c = contentBox({ w: p.width, h: p.height }, s.viewMode === "split");
  e.setView(clampView({ ...v, y: v.y + margin }, c, s.box, c.x, s.cover));
}

/**
 * Panel đè mép trái canvas (`cover` > 0) hoặc khung canvas co giãn theo tấm trượt / bàn phím (`followSelection`, điện
 * thoại): cuộn để khối đang chọn của page active lộ ra. Gọi lại sau mọi lần khung nhìn bị đặt lại theo khung (đổi cỡ
 * khung, vừa khung, chia đôi) vì chúng căn lại trang mà không biết panel.
 */
export function revealSelection() {
  const s = editorStore.getState();
  const cs = chapterStore.getState();
  if (cs.cover <= 0 && !cs.followSelection) return;
  const box = s.selection ? s.doc?.text_boxes.find((b) => b.id === s.selection) : undefined;
  const meta = cs.pages.find((p) => p.id === cs.activePageId);
  if (!box || !meta || s.pageId !== meta.id) return;
  const c = contentBox({ w: meta.width, h: meta.height }, cs.viewMode === "split");
  const next = revealBlockView(box, s.view, cs.box, cs.cover, c, c.x);
  if (next) s.setView(next);
}

/**
 * Mở panel rộng `cover` px đè mép trái canvas có dời khung nhìn để lộ khối đang chọn (page active) không — khối nằm dưới
 * panel, hoặc bị cắt ở mép dưới / phải. Dời là ảnh đổi chỗ ngay dưới con trỏ nên lần bấm thứ hai của nhấp đúp trượt khối.
 */
export function selectionUnderCover(cover: number): boolean {
  const s = editorStore.getState();
  const cs = chapterStore.getState();
  const box = s.selection ? s.doc?.text_boxes.find((b) => b.id === s.selection) : undefined;
  const meta = cs.pages.find((p) => p.id === cs.activePageId);
  if (!box || !meta || s.pageId !== meta.id || cs.box.w === 0) return false;
  const c = contentBox({ w: meta.width, h: meta.height }, cs.viewMode === "split");
  return revealWouldMove(box, s.view, cs.box, cover, c, c.x);
}
