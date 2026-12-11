/**
 * Canvas màn chương: hiện từng trang một — chỉ page đang sửa (active), vẽ qua transform `view` (toạ độ page) trên 1
 * Stage bằng khung nhìn (không bao giờ bằng page — giới hạn canvas Safari). Đổi trang ở cột trang / pager / phím ←/→.
 *
 * Chế độ xem (chapterStore): Gốc = ảnh gốc, ẩn chữ; Dịch = ảnh sạch + chữ; Chia đôi = thêm cột Gốc bên trái cùng
 * Stage (cuộn/zoom đồng bộ tự nhiên), chỉ cột Dịch nhận thao tác — bấm/kéo ở cột Gốc = kéo canvas.
 *
 * Mở chương / đổi trang / bật-tắt chia đôi: vừa khung theo chính page đó (`fitScale` — trọn page dạng tờ, trần
 * 100%), căn giữa ngang; đã tự zoom thì giữ zoom. Page đang chạy AI (`processing`) hiện ảnh gốc + nhãn trạng thái,
 * không vẽ chữ.
 *
 * Cuộn = cuộn trong page; cuộn tiếp khi đã ở mép dưới/trên = sang trang sau/trước (`wheel-page-flip.ts`, trượt nhẹ
 * ~200ms, tắt khi `prefers-reduced-motion`; xuống thì vào đầu trang mới, lên thì vào cuối trang mới); Ctrl/Cmd+cuộn = zoom quanh con trỏ; Space giữ (hoặc chuột giữa) + kéo = kéo canvas.
 * Sửa chữ = textarea HTML phủ lên box.
 *
 * Cảm ứng (điện thoại, tablet): 2 ngón = chụm zoom quanh điểm giữa + kéo; 1 ngón ở công cụ Chọn kéo nền = kéo canvas
 * (chạm không di = bỏ chọn), chạm khối = chọn, kéo khối = di chuyển; công cụ vẽ (Chữ, Quét chữ, Tẩy chữ) dùng 1 ngón
 * như chuột. Ngón thứ hai đặt xuống (kể cả khi ngón đầu nằm trên khối / tay nắm) = chụm: bỏ nét / khung đang vẽ dở, huỷ
 * kéo / đổi cỡ khối (khối về chỗ cũ, không ghi lịch sử) và trả lại khối đang chọn trước lúc chạm. Ngón thứ ba bị bỏ qua;
 * nhấc một ngón mà còn ≥ 2 ngón thì chụm tiếp theo cặp mới.
 */
import Konva from "konva";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Stage as KStage, Layer } from "react-konva";
import { useT } from "../../../i18n/t.ts";
import { addBox, editText, newTextBox } from "../actions.ts";
import { chapterStore, effectiveMode, revealSelection, useChapterStore } from "../chapter-store.ts";
import { canvasFont, type FontKit } from "../fonts.ts";
import { lineStep, verticalOffset } from "../measure.ts";
import {
  clampView,
  contentBox,
  EDGE,
  FIT_EDGE,
  fitScale,
  fitsAxis,
  pageStartView,
  screenToPage,
} from "../page-layout.ts";
import { editorStore, useEditor, type View } from "../store.ts";
import { type FlipState, initialFlip, stepFlip } from "../wheel-page-flip.ts";
import { cancelBoxGestures } from "./cancel-box-gesture.ts";
import { BrushCursor, MaskLayer } from "./MaskLayer.tsx";
import { OcrConfirmBar, OcrOverlay, type PageRect } from "./OcrSelect.tsx";
import { PageSlot, type SlotImages, type SlotProcessing } from "./PageSlot.tsx";
import { drawnBox } from "./TextBoxNode.tsx";
import { TextLayer } from "./TextLayer.tsx";

const MIN_SCALE = 0.1;
const MAX_SCALE = 4;
/** Ngón tay di quá chừng này (px) thì là kéo, không còn là chạm. */
const TAP_SLOP = 8;

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Chạm trúng khối kéo được hoặc tay nắm của Transformer: Konva lo kéo / đổi cỡ, canvas không kéo theo. */
const ownsTouch = (target: Konva.Node) =>
  target.getParent() instanceof Konva.Transformer ||
  !!target.findAncestor((n: Konva.Node) => n.name() === "text-box" && n.draggable(), true);

const normRect = (a: { x: number; y: number }, b: { x: number; y: number }): PageRect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
});

const clipRect = (r: PageRect, page: { w: number; h: number }): PageRect => {
  const x = Math.max(0, r.x);
  const y = Math.max(0, r.y);
  return { x, y, w: Math.min(page.w, r.x + r.w) - x, h: Math.min(page.h, r.y + r.h) - y };
};

/** memo: tự đọc store bên trong; props ổn định → màn chương render lại (gõ ở bảng) không vẽ lại canvas. */
export const ChapterCanvas = memo(function ChapterCanvas(props: {
  kit: FontKit;
  images: Map<string, SlotImages>;
  /** Page đang chạy AI theo tiến độ chương (vắng mặt = chờ dịch, xong hoặc lỗi). */
  processing: ReadonlyMap<string, SlotProcessing>;
  defaultFont: string;
  ocrPending: PageRect[];
  onOcr(r: PageRect): void;
  onImageError(msg: string | null): void;
  /** Đổi page active như pager (lưu page cũ trước); resolve khi xong. */
  onActivate(pageId: string): Promise<void>;
}) {
  const { kit } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const pages = useChapterStore((s) => s.pages);
  const view = useEditor((s) => s.view);
  const tool = useEditor((s) => s.tool);
  const showOriginal = useChapterStore((s) => effectiveMode(s) === "original");
  const split = useChapterStore((s) => s.viewMode === "split");
  const activeId = useEditor((s) => s.pageId);
  const [draft, setDraft] = useState<PageRect | null>(null);
  /** Khung OCR đã kéo xong, chờ người dùng xác nhận (thanh nổi / Enter) hoặc huỷ (Esc) — chưa gửi gì lên server. */
  const [proposal, setProposal] = useState<PageRect | null>(null);
  const [space, setSpace] = useState(false);
  const gesture = useRef<{
    kind: "pan" | "rect" | "paint" | "pinch";
    sx: number;
    sy: number;
    start: View;
    from: { x: number; y: number };
    /** Chụm: khoảng cách hai ngón lúc bắt đầu. */
    d0?: number;
    /** Kéo nền bằng ngón: chạm không di (`!moved`) = bỏ chọn khối. */
    tap?: boolean;
    moved?: boolean;
  } | null>(null);
  /** Ngón đang chạm canvas (pointerId → toạ độ trong khung). */
  const touches = useRef(new Map<number, Pt>());
  /** Khối đang chọn lúc ngón đầu chạm: ngón đầu chạm khối là chọn nó, thành chụm thì trả lại lựa chọn này. */
  const selectedAtTouch = useRef<string | null>(null);
  const [fitted, setFitted] = useState(false);
  const flip = useRef<FlipState>(initialFlip);
  const flipping = useRef(false);
  /** Khung nhìn do lần vừa khung gần nhất đặt; khung nhìn hiện tại khác nó = người dùng đã cuộn/zoom/đổi trang. */
  const lastFit = useRef<View | null>(null);

  const active = pages.find((p) => p.id === activeId);
  const pw = active?.width ?? 0;
  const ph = active?.height ?? 0;
  const page = useMemo(() => ({ w: pw, h: ph }), [pw, ph]);
  const content = contentBox(page, split);

  // Toạ độ ngón theo sự kiện gốc (pha capture, trước Konva): lúc khối đang kéo / đổi cỡ Konva bỏ pointermove của Stage,
  // đọc qua Stage thì toạ độ ngón đầu cũ đi và mốc chụm lệch (khung nhìn giật khi ngón thứ hai chạm).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !touches.current.has(e.pointerId)) return;
      const r = el.getBoundingClientRect();
      touches.current.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    el.addEventListener("pointermove", move, true);
    return () => el.removeEventListener("pointermove", move, true);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (!e) return;
      const box = { w: e.contentRect.width, h: e.contentRect.height };
      setSize(box);
      chapterStore.getState().setBox(box);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Lần đầu có page active + khung đã đo: vừa khung theo page đó. Khung đổi cỡ khi chưa ai động vào khung nhìn
  // (panel ngữ cảnh mở/thu sau lần đo đầu) → vừa lại. Đổi trang sau đó do chapterStore.setActive đặt khung nhìn.
  useEffect(() => {
    if (size.w === 0 || page.w === 0) return;
    if (fitted && editorStore.getState().view !== lastFit.current) return;
    const v = pageStartView(page, chapterStore.getState().viewMode === "split", size);
    lastFit.current = v;
    editorStore.getState().setView(v);
    setFitted(true);
  }, [fitted, size, page]);

  // Khung đổi cỡ sau khi người dùng đã động vào khung nhìn (thu/mở panel Văn bản 560px, đổi trang rồi mới đổi cỡ):
  // chưa tự zoom → vừa lại theo bề rộng mới, giữ điểm page đang ở mép trên; đã zoom → giữ mức, chỉ kẹp/căn giữa lại.
  const lastSize = useRef(size);
  useEffect(() => {
    const prev = lastSize.current;
    lastSize.current = size;
    if (prev.w === size.w && prev.h === size.h) return;
    const v = editorStore.getState().view;
    // Chưa vừa lần đầu / chưa ai động vào khung nhìn → effect vừa khung ở trên lo.
    if (!fitted || size.w === 0 || page.w === 0 || v === lastFit.current) return;
    const c = contentBox(page, chapterStore.getState().viewMode === "split");
    if (chapterStore.getState().zoomed) {
      editorStore.getState().setView(clampView(v, c, size, c.x, chapterStore.getState().cover));
      return;
    }
    const topY = (FIT_EDGE - v.y) / v.scale;
    const scale = fitScale(c, page, size, MIN_SCALE);
    editorStore.getState().setView(clampView({ scale, x: 0, y: FIT_EDGE - topY * scale }, c, size, c.x));
  }, [fitted, size, page]);

  // Bật/tắt chia đôi: vừa lại theo nội dung mới (trừ khi đã tự zoom), giữ điểm page đang ở giữa khung.
  const lastSplit = useRef(split);
  useEffect(() => {
    if (lastSplit.current === split) return;
    lastSplit.current = split;
    if (!fitted || size.w === 0 || page.w === 0) return;
    const v = editorStore.getState().view;
    const c = contentBox(page, split);
    const midY = (size.h / 2 - v.y) / v.scale;
    const scale = chapterStore.getState().zoomed ? v.scale : fitScale(c, page, size, MIN_SCALE);
    editorStore.getState().setView(clampView({ scale, x: 0, y: size.h / 2 - midY * scale }, c, size, c.x));
  }, [fitted, split, size, page]);

  // Khung đổi cỡ / bật chia đôi vừa căn lại trang mà không biết panel đè mép trái: lộ lại khối đang chọn (chạy sau các
  // effect đặt khung nhìn ở trên).
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi khung hoặc chế độ chia đôi đổi.
  useEffect(() => {
    revealSelection();
  }, [size, split]);

  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && t.closest("input, textarea, select, [contenteditable]");
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !isField(e.target) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setSpace(true);
      }
    };
    const up = (e: KeyboardEvent) => e.code === "Space" && setSpace(false);
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, []);

  // Đổi công cụ / đổi trang → bỏ khung OCR chờ xác nhận (toạ độ thuộc page cũ).
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy lại khi tool/page đổi.
  useEffect(() => setProposal(null), [tool, activeId]);

  const confirmOcr = () => {
    if (!proposal) return;
    setProposal(null);
    props.onOcr(proposal);
  };

  // Enter = OCR khung đang chờ, Esc = bỏ khung. Bắt ở pha capture để đi trước bảng phím tắt chung (Esc = bỏ chọn khối).
  useEffect(() => {
    if (!proposal) return;
    const on = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") setProposal(null);
      else if (e.key === "Enter" && !(t instanceof HTMLElement && t.closest("button, a"))) {
        setProposal(null);
        props.onOcr(proposal);
      } else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    addEventListener("keydown", on, true);
    return () => removeEventListener("keydown", on, true);
  }, [proposal, props.onOcr]);

  const setView = (v: View) =>
    editorStore.getState().setView(clampView(v, content, size, content.x, chapterStore.getState().cover));
  /** Toạ độ màn hình → toạ độ trong page active. */
  const toPage = (p: { x: number; y: number }) => screenToPage(p, view);

  /** Sang trang kế/trước theo hướng cuộn; hiệu ứng trượt ngắn sau khi page mới đã vào. */
  const flipTo = async (dir: 1 | -1) => {
    const list = chapterStore.getState().pages;
    const from = list.findIndex((p) => p.id === editorStore.getState().pageId);
    const target = list[from + dir];
    if (!target || flipping.current) return;
    flipping.current = true;
    try {
      await props.onActivate(target.id);
      const cs = chapterStore.getState();
      if (cs.activePageId !== target.id) return; // đổi trang không thành (lỗi lưu…) — ở lại
      // Lên: vào cuối page mới (đọc webtoon ngược); kẹp view đưa y về mép dưới.
      if (dir < 0) {
        const v = editorStore.getState().view;
        const c = contentBox({ w: target.width, h: target.height }, cs.viewMode === "split");
        editorStore.getState().setView(clampView({ ...v, y: Number.NEGATIVE_INFINITY }, c, cs.box, c.x));
      }
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        wrapRef.current?.animate(
          [
            { opacity: 0.2, transform: `translateY(${dir * 28}px)` },
            { opacity: 1, transform: "none" },
          ],
          { duration: 200, easing: "ease-out" },
        );
    } finally {
      flipping.current = false;
    }
  };

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const { deltaX, deltaY, ctrlKey, metaKey, shiftKey } = e.evt;
    // Khung nhìn tươi: nhiều wheel đến trước khi React vẽ lại thì closure `view` đã cũ.
    const view = editorStore.getState().view;
    if (!gesture.current && !editorStore.getState().editing) {
      const ph = content.h * view.scale;
      const fits = fitsAxis(ph, size.h);
      const idx = pages.findIndex((p) => p.id === activeId);
      const r = stepFlip(flip.current, {
        t: e.evt.timeStamp,
        deltaX,
        deltaY,
        deltaMode: e.evt.deltaMode,
        modified: ctrlKey || metaKey || shiftKey,
        // Đầu page vừa vào nằm ở FIT_EDGE (< EDGE của clampView) — vẫn là mép trên, cuộn lên được là sang trang trước ngay.
        atTop: fits || view.y >= FIT_EDGE - 0.5,
        atBottom: fits || view.y <= size.h - ph - EDGE + 0.5,
        hasPrev: idx > 0,
        hasNext: idx >= 0 && idx < pages.length - 1,
        // Giữ nút chuột / đang kéo hoặc đổi cỡ box: không đổi trang (id box lặp giữa các page). Chỉ đọc trạng thái
        // tự reset của trình duyệt/Konva — không giữ cờ riêng (thả chuột ngoài Stage sẽ làm cờ kẹt).
        busy: e.evt.buttons !== 0 || Konva.isDragging() || Konva.isTransforming(),
        frameH: size.h,
      });
      flip.current = r.state;
      if (r.flip) return void flipTo(r.flip);
      if (r.locked) return; // quán tính sau lần đổi: không cuộn page mới
    }
    if (ctrlKey || metaKey) {
      chapterStore.getState().setZoomed(true);
      const p = e.target.getStage()?.getPointerPosition() ?? { x: size.w / 2, y: size.h / 2 };
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * Math.exp(-deltaY * 0.0015)));
      const at = screenToPage(p, view);
      setView({ scale, x: p.x - at.x * scale, y: p.y - at.y * scale });
    } else if (shiftKey) setView({ ...view, x: view.x - deltaY });
    else setView({ ...view, x: view.x - deltaX, y: view.y - deltaY });
  };

  /** Toạ độ trong khung canvas của một pointer (nhiều ngón: không dựa vào con trỏ chung của Stage). */
  const local = (ev: PointerEvent): Pt => {
    const r = wrapRef.current?.getBoundingClientRect();
    return { x: ev.clientX - (r?.left ?? 0), y: ev.clientY - (r?.top ?? 0) };
  };

  /** Đặt mốc chụm theo 2 ngón đầu còn chạm và khung nhìn hiện tại: khung nhìn không nhảy khi tập ngón đổi. */
  const anchorPinch = () => {
    const [a, b] = [...touches.current.values()];
    if (!a || !b) {
      gesture.current = null;
      return;
    }
    const m = mid(a, b);
    const v = editorStore.getState().view;
    gesture.current = {
      kind: "pinch",
      sx: m.x,
      sy: m.y,
      start: v,
      from: screenToPage(m, v),
      d0: Math.max(1, dist(a, b)),
    };
  };

  /** Ngón thứ hai (hoặc thứ ba) chạm: bỏ việc ngón đầu đang làm dở rồi chụm zoom. */
  const startPinch = (stage: Konva.Stage) => {
    const g = gesture.current;
    const s = editorStore.getState();
    if (g?.kind === "paint") s.setMask({ strokes: s.mask.strokes.slice(0, -1) });
    if (g?.kind === "rect") setDraft(null);
    cancelBoxGestures(stage);
    if (editorStore.getState().selection !== selectedAtTouch.current) s.select(selectedAtTouch.current);
    anchorPinch();
  };

  const onDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage();
    const p = stage?.getPointerPosition();
    if (!stage || !p) return;
    const touch = e.evt.pointerType === "touch";
    if (touch) {
      touches.current.set(e.evt.pointerId, local(e.evt));
      if (touches.current.size === 1) selectedAtTouch.current = editorStore.getState().selection;
      else return startPinch(stage);
    }
    const s = editorStore.getState();
    const base = { sx: p.x, sy: p.y, start: view, from: toPage(p) };
    // Cột Gốc khi chia đôi chỉ để xem: kéo = kéo canvas.
    if (space || e.evt.button === 1 || (split && e.evt.button === 0 && base.from.x < 0)) {
      gesture.current = { kind: "pan", ...base };
      return;
    }
    if (e.evt.button !== 0) return;
    if (tool === "select") {
      const empty =
        e.target === stage || e.target.getLayer()?.listening() === false || e.target.getParent()?.listening() === false;
      // Ngón tay không có cuộn chuột: kéo nền (hoặc khối không kéo được) = kéo canvas; chạm nền không di = bỏ chọn.
      if (touch && !ownsTouch(e.target)) {
        gesture.current = { kind: "pan", ...base, tap: empty };
        return;
      }
      if (empty) s.select(null);
      return;
    }
    if (s.readOnly || !active) return;
    if (tool === "brush" || tool === "eraser") {
      gesture.current = { kind: "paint", ...base };
      const stroke = {
        mode: tool === "brush" ? ("paint" as const) : ("erase" as const),
        size: s.mask.size,
        points: [base.from.x, base.from.y],
      };
      s.setMask({ strokes: [...s.mask.strokes, stroke] });
      return;
    }
    gesture.current = { kind: "rect", ...base };
    setProposal(null);
    setDraft({ ...base.from, w: 0, h: 0 });
  };

  const onMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const g = gesture.current;
    const p = e.target.getStage()?.getPointerPosition();
    if (!g || !p) return;
    if (g.kind === "pinch") {
      const [a, b] = [...touches.current.values()];
      if (!a || !b || !g.d0) return;
      const m = mid(a, b);
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, (g.start.scale * dist(a, b)) / g.d0));
      if (Math.abs(scale - g.start.scale) > 0.01) chapterStore.getState().setZoomed(true);
      return setView({ scale, x: m.x - g.from.x * scale, y: m.y - g.from.y * scale });
    }
    if (g.kind === "pan") {
      if (Math.abs(p.x - g.sx) + Math.abs(p.y - g.sy) > TAP_SLOP) g.moved = true;
      return setView({ ...g.start, x: g.start.x + p.x - g.sx, y: g.start.y + p.y - g.sy });
    }
    const at = toPage(p);
    if (g.kind === "rect") return setDraft(normRect(g.from, at));
    const s = editorStore.getState();
    const strokes = s.mask.strokes.slice();
    const last = strokes.at(-1);
    if (!last) return;
    strokes[strokes.length - 1] = { ...last, points: [...last.points, at.x, at.y] };
    s.setMask({ strokes });
  };

  const onUp = (e?: Konva.KonvaEventObject<PointerEvent>) => {
    if (e?.evt.pointerType === "touch") {
      touches.current.delete(e.evt.pointerId);
      // Chụm xong: ngón còn lại không kéo tiếp (tránh khung nhìn giật theo ngón đó). Còn ≥ 2 ngón (ngón thứ ba): chụm
      // tiếp theo cặp mới, mốc mới.
      if (gesture.current?.kind === "pinch") {
        if (touches.current.size >= 2) anchorPinch();
        else gesture.current = null;
        return;
      }
    }
    const g = gesture.current;
    gesture.current = null;
    if (g?.kind === "pan" && g.tap && !g.moved) editorStore.getState().select(null);
    if (g?.kind !== "rect" || !draft || !active) return;
    setDraft(null);
    const s = editorStore.getState();
    const page = { w: active.width, h: active.height };
    if (tool === "ocr") {
      const r = clipRect(draft, page);
      if (r.w >= 8 && r.h >= 8) setProposal(r);
      return;
    }
    if (tool === "text" && s.layout) {
      const r = draft.w < 16 || draft.h < 16 ? { x: draft.x - 80, y: draft.y - 30, w: 160, h: 60 } : draft;
      const id = `tb-${crypto.randomUUID().slice(0, 8)}`;
      s.apply(addBox(newTextBox(id, r, props.defaultFont, null)));
      s.setTool("select");
      s.select(id);
      s.setEditing(id);
    }
  };

  // Vùng nhìn theo toạ độ page.
  const viewport = { x: -view.x / view.scale, y: -view.y / view.scale, w: size.w / view.scale, h: size.h / view.scale };
  // Đã xem ảnh gốc 1 lần → giữ layer gốc của page đang hiện (bật/tắt không tải lại).
  const [originalSeen, setOriginalSeen] = useState(false);
  if (showOriginal && !originalSeen) setOriginalSeen(true);
  const cursor = space ? "grab" : tool === "select" ? "default" : "crosshair";

  return (
    <div ref={wrapRef} className="ed-canvas" style={{ cursor }}>
      {size.w > 0 && (
        <KStage
          width={size.w}
          height={size.h}
          scaleX={view.scale}
          scaleY={view.scale}
          x={view.x}
          y={view.y}
          onWheel={onWheel}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          onPointerCancel={onUp}
        >
          {active && (
            <Layer listening={false}>
              {split && (
                <PageSlot
                  key={`orig:${active.id}`}
                  pageId={active.id}
                  size={page}
                  x={content.x}
                  images={props.images.get(active.id)}
                  viewport={{ ...viewport, x: viewport.x - content.x }}
                  scale={view.scale}
                  showOriginal
                  keepOriginal={false}
                  onImageError={props.onImageError}
                />
              )}
              <PageSlot
                key={active.id}
                pageId={active.id}
                size={page}
                images={props.images.get(active.id)}
                viewport={viewport}
                scale={view.scale}
                showOriginal={showOriginal}
                processing={props.processing.get(active.id)}
                keepOriginal={originalSeen && !split}
                onImageError={props.onImageError}
              />
            </Layer>
          )}
          {!showOriginal && active && !props.processing.has(active.id) && <TextLayer kit={kit} viewport={viewport} />}
          <MaskLayer />
          {(tool === "brush" || tool === "eraser") && !space && <BrushCursor mode={tool} />}
          <OcrOverlay draft={draft} proposal={proposal} pending={props.ocrPending} />
        </KStage>
      )}
      {proposal && (
        <OcrConfirmBar
          rect={proposal}
          view={view}
          frame={size}
          onConfirm={confirmOcr}
          onCancel={() => setProposal(null)}
        />
      )}
      <TextEditOverlay kit={kit} />
    </div>
  );
});

/** Textarea phủ đúng vị trí/xoay/cỡ chữ của box; blur hoặc Ctrl/Cmd+Enter = lưu, Esc = huỷ. */
function TextEditOverlay({ kit }: { kit: FontKit }) {
  const { t } = useT();
  const editing = useEditor((s) => s.editing);
  const box = useEditor((s) => (s.editing ? s.doc?.text_boxes.find((b) => b.id === s.editing) : undefined));
  const view = useEditor((s) => s.view);
  const ref = useRef<HTMLTextAreaElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (!editing) return;
    cancelled.current = false;
    ref.current?.focus();
    ref.current?.select();
  }, [editing]);

  if (!editing || !box) return null;
  const k = view.scale;
  // Cùng box canvas đang vẽ (wrap lại khi lines rỗng, auto_fit có thể đổi cỡ): font, giãn dòng và dy khớp chữ trên canvas.
  const drawn = drawnBox(box, kit);
  const metrics = kit.metrics(box.font_family);
  const commit = (value: string) => {
    const s = editorStore.getState();
    s.setEditing(null);
    if (cancelled.current || !s.layout || value.normalize("NFC") === box.text) return;
    s.apply(editText(box.id, value, s.layout));
  };
  return (
    <textarea
      ref={ref}
      aria-label={t("editor.chapterCanvas.editText")}
      className="ed-textedit"
      defaultValue={box.text}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          cancelled.current = true;
          e.currentTarget.blur();
        } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.blur();
      }}
      style={{
        left: view.x + box.x * k,
        top: view.y + box.y * k,
        width: box.w * k,
        height: box.h * k,
        transform: `rotate(${box.rotation}deg)`,
        font: canvasFont(box.font_family, drawn.font_size * k),
        lineHeight: `${lineStep(metrics, drawn.font_size, box.line_height) * k}px`,
        // Từng cạnh riêng (không dùng shorthand `padding`): khi chỉ `pad` đổi, React không để paddingTop bị ghi đè.
        // Textarea neo mép trên; căn giữa dọc = đẩy chữ xuống đúng dy như linePlacements của box canvas đang vẽ.
        paddingTop: (box.pad + verticalOffset(drawn, metrics)) * k,
        paddingRight: box.pad * k,
        paddingBottom: box.pad * k,
        paddingLeft: box.pad * k,
        textAlign: box.align,
        color: box.fill,
      }}
    />
  );
}
