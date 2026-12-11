/**
 * Panel ngữ cảnh cạnh rail công cụ: đầu panel 44px (tiêu đề + thao tác riêng của panel + nút thu) + thân cuộn. Panel
 * khối (272px) đè lên canvas (`overlay`: không chiếm cột nên canvas giữ nguyên bề ngang khi đóng/mở); Bản dịch / Tìm /
 * Hiệu đính (560px) vẫn chiếm cột bên cạnh canvas.
 * Thu panel chỉ ẩn (`hidden`) — giữ nội dung đã mount (kết quả xem trước Tìm/Thay). `focus` = yêu cầu focus 1 phần tử
 * trong panel (Ctrl/Cmd+F → ô tìm); `seq` đổi = yêu cầu mới, chạy sau khi panel đã hiện.
 * Điện thoại (`sheet`): panel là tấm trượt dưới canvas (CSS), có vạch nắm ở đầu — kéo đầu panel xuống quá
 * `SHEET_CLOSE_PX` (hoặc vuốt nhanh xuống) = thu, như nút ×.
 */
import { type ReactNode, type PointerEvent as ReactPointerEvent, type Ref, useEffect, useRef } from "react";
import { useT } from "../../i18n/t.ts";
import { CloseIcon } from "./tool-icons.tsx";

export type FocusRequest = { seq: number; selector: string };

/** Kéo đầu tấm trượt xuống quá chừng này (px) thì thu. */
export const SHEET_CLOSE_PX = 72;
/** Vuốt xuống nhanh hơn (px/ms) cũng thu dù chưa kéo đủ xa. */
const SHEET_FLICK = 0.6;

/** Thả tay sau khi kéo đầu tấm trượt xuống `dy` px trong `ms`: thu hay trả về chỗ cũ. */
export const sheetShouldClose = (dy: number, ms: number) =>
  dy >= SHEET_CLOSE_PX || (dy > 16 && ms > 0 && dy / ms >= SHEET_FLICK);

export function ContextPanel(props: {
  /** Tên truy cập của `<aside>`. */
  title: string;
  /** Chữ ở đầu panel (mặc định `title`). */
  heading?: string;
  /** Nút riêng của panel, đặt trước nút thu. */
  actions?: ReactNode;
  open: boolean;
  wide: boolean;
  /** Đè lên canvas thay vì chiếm cột. */
  overlay?: boolean;
  /** Phần tử `<aside>` — đo bề ngang panel che canvas. */
  elRef?: Ref<HTMLElement>;
  /** Điện thoại: tấm trượt từ dưới lên, kéo đầu panel xuống để thu. */
  sheet?: boolean;
  onClose(): void;
  focus?: FocusRequest | null;
  children: ReactNode;
}) {
  const { t } = useT();
  const ref = useRef<HTMLElement | null>(null);
  const done = useRef(0);
  const drag = useRef<{ id: number; y: number; t: number; dy: number } | null>(null);
  const { focus, open } = props;
  // Thu bằng đường khác giữa lúc kéo (×, Esc, bỏ chọn) → bỏ dấu kéo dở (vị trí và `transition: none` lúc kéo) để lần
  // mở sau không lệch và còn hiệu ứng trả về.
  useEffect(() => {
    if (open) return;
    drag.current = null;
    if (ref.current) {
      ref.current.style.transform = "";
      ref.current.style.transition = "";
    }
  }, [open]);

  const onGrab = (e: ReactPointerEvent<HTMLElement>) => {
    if (!props.sheet || drag.current || (e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    drag.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (ref.current) ref.current.style.transition = "none";
  };
  const onDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dy = Math.max(0, e.clientY - d.y);
    if (ref.current) ref.current.style.transform = d.dy ? `translateY(${d.dy}px)` : "";
  };
  const onRelease = (e: ReactPointerEvent<HTMLElement>, cancelled = false) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const el = ref.current;
    if (el) {
      el.style.transition = "";
      el.style.transform = "";
    }
    if (!cancelled && sheetShouldClose(d.dy, e.timeStamp - d.t)) props.onClose();
  };
  // Không có dependency: phần tử cần focus có thể vừa mount ở lần render sau (panel Tìm mở lần đầu).
  useEffect(() => {
    if (!focus || !open || done.current === focus.seq) return;
    const el = ref.current?.querySelector<HTMLElement>(focus.selector);
    if (!el || el.offsetParent === null) return;
    done.current = focus.seq;
    el.focus();
    if (el instanceof HTMLInputElement) el.select();
  });
  return (
    <aside
      ref={(el) => {
        ref.current = el;
        if (typeof props.elRef === "function") props.elRef(el);
        else if (props.elRef) props.elRef.current = el;
      }}
      className="cw-panel"
      data-wide={props.wide || undefined}
      data-overlay={props.overlay || undefined}
      data-sheet={props.sheet || undefined}
      aria-label={props.title}
      hidden={!props.open}
    >
      {props.sheet && (
        // Vạch nắm chỉ để nhìn: kéo cả đầu panel (trừ nút) đều thu được; nút × là đường cho bàn phím / trình đọc.
        <div
          className="cw-panel-grip"
          aria-hidden="true"
          onPointerDown={onGrab}
          onPointerMove={onDrag}
          onPointerUp={(e) => onRelease(e)}
          onPointerCancel={(e) => onRelease(e, true)}
        />
      )}
      <div
        className="cw-panel-head"
        onPointerDown={onGrab}
        onPointerMove={onDrag}
        onPointerUp={(e) => onRelease(e)}
        onPointerCancel={(e) => onRelease(e, true)}
      >
        <h2>{props.heading ?? props.title}</h2>
        {props.actions}
        <button
          type="button"
          className="icon-btn"
          aria-label={t("chapter.contextPanel.collapse")}
          title={t("chapter.contextPanel.collapse")}
          onClick={props.onClose}
        >
          <CloseIcon size={16} />
        </button>
      </div>
      <div className="cw-panel-body">{props.children}</div>
    </aside>
  );
}
