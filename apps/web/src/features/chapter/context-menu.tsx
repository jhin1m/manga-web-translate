/**
 * Menu nổi dùng chung (chuột phải thumbnail trang / ảnh gốc, menu "⋯" thanh trên): `div role="menu"` vị trí fixed tại
 * `at` (kẹp trong viewport), focus mục đầu bật được, ↑/↓/Home/End di chuyển, Esc / Tab / bấm ngoài / cuộn / đổi cỡ cửa
 * sổ → đóng. Esc và chọn mục trả focus về `anchor` (phần tử mở menu). `keepClear`: menu không bao giờ đè lên phần tử đó
 * (dải ảnh nhỏ trên máy cảm ứng). Dải là cột dọc (tablet, điện thoại lớn xoay ngang) → menu nằm bên trái cột. Dải nằm
 * ngang (điện thoại) — không đủ chỗ phía dưới thì lật lên ngay trên nó; phía trên cũng thiếu chỗ (điện thoại
 * xoay ngang) thì menu thấp lại trong phần trống phía trên và cuộn bên trong, mục cuối còn thấy bị cắt khoảng một nửa để
 * lộ ra là còn mục bên dưới. Không có `keepClear` (dùng chuột, menu thanh trên): hết chỗ phía dưới mà bị kẹp lên đè
 * `anchor` thì menu dời sang bên trái `anchor` (nút trong cột thumbnail: bên trái cả cột, không che ảnh nhỏ nào) — bấm lại
 * nút luôn là đóng menu, không trúng mục nào.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CheckIcon } from "./tool-icons.tsx";

export type MenuItem = {
  label: string;
  run(): void;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  /** Có giá trị → mục bật/tắt (`menuitemcheckbox`). */
  checked?: boolean;
};

export type MenuAt = { x: number; y: number };

/** Điểm mở menu bằng bàn phím: góc dưới trái phần tử. */
export const menuAtElement = (el: HTMLElement): MenuAt => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.bottom + 4 };
};

/** Phím mở menu ngữ cảnh khi phần tử đang focus: Shift+F10 hoặc phím Menu. */
export const isMenuKey = (e: { key: string; shiftKey: boolean }) =>
  e.key === "ContextMenu" || (e.shiftKey && e.key === "F10");

/** Menu thấp hơn nội dung: cuộn bên trong; cuộn tới cuối không kéo trang theo (cuộn ngoài menu là đóng menu). */
const scrollBox = (maxHeight: number) => ({ maxHeight, overflowY: "auto", overscrollBehavior: "contain" }) as const;

/**
 * Chiều cao (gồm viền) cho menu chỉ có `room` px mà không hiện hết mục: đường cắt rơi đúng ranh giới hai mục thì menu
 * trông như đã đủ mục, không ai biết còn mục bên dưới để cuộn tới. Mục bị cắt đã hiện 40–60% thì giữ nguyên `room`; không
 * thì hạ xuống mức lớn nhất ≤ `room` mà mục cuối còn thấy hiện đúng một nửa. Không đủ chỗ cho nửa mục đầu thì giữ `room`.
 */
const peekHeight = (el: HTMLElement, room: number) => {
  const frame = el.clientTop + Number.parseFloat(getComputedStyle(el).borderBottomWidth);
  // Đáy phần thấy được, tính từ mép trong viền trên (cùng gốc với `offsetTop` của các mục).
  const clip = room - frame;
  let half: number | undefined;
  for (const item of el.querySelectorAll<HTMLElement>(":scope > button")) {
    const seen = (clip - item.offsetTop) / item.offsetHeight;
    if (seen >= 0.4 && seen <= 0.6) return room;
    const mid = item.offsetTop + item.offsetHeight / 2;
    if (mid <= clip) half = mid;
  }
  return half === undefined ? room : half + frame;
};

export function ContextMenu(props: {
  at: MenuAt;
  items: MenuItem[];
  label: string;
  anchor?: HTMLElement | null;
  /** Neo theo cạnh phải của `at` (menu "⋯" sát mép phải thanh trên). */
  alignRight?: boolean;
  /**
   * Vùng menu không được đè lên: dải ảnh nhỏ chứa nút mở menu (máy cảm ứng). Đè lên dải là che chính nút ⋯ và các ảnh
   * nhỏ, lần chạm sau vào đó thành bấm mục menu (đổi thứ tự, ẩn trang, quét lại…).
   */
  keepClear?: HTMLElement | null;
  onClose(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; maxHeight?: number } | null>(null);
  const { onClose, anchor } = props;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;

  // Đo menu rồi kẹp trong viewport (lề 8px) trước khi vẽ.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = r.width;
    // Cao đủ mọi mục, kể cả khi lần đo trước đã giới hạn chiều cao (phần bị cuộn khuất = scrollHeight − clientHeight).
    const height = r.height + el.scrollHeight - el.clientHeight;
    const inX = (v: number) => Math.max(8, Math.min(v, innerWidth - width - 8));
    let left = inX(props.alignRight ? props.at.x - width : props.at.x);
    let top = Math.max(8, Math.min(props.at.y, innerHeight - height - 8));
    let maxHeight: number | undefined;
    const keep = props.keepClear?.getBoundingClientRect();
    const a = anchor?.getBoundingClientRect();
    // Menu thả xuống từ dưới `anchor` mà bị kẹp lên đè chính nó. Chuột phải mở tại con trỏ, ngay trong thumbnail
    // (`at` nằm trong `anchor`) thì giữ tại chỗ đó.
    const covers =
      a && props.at.y >= a.bottom && top < a.bottom && top + height > a.top && left < a.right && left + width > a.left;
    // Cột dọc sát mép phải, hoặc nút sắp bị đè: đứng hẳn bên trái thì kẹp theo chiều dọc bao nhiêu cũng không che nút.
    // Nút nằm trong cột thumbnail thì đứng bên trái cả cột: ⋯ ở góc ảnh nhỏ, sát ngay nó là che chính ảnh đó.
    const column = anchor?.closest(".cw-thumbs")?.getBoundingClientRect();
    const beside = keep ? keep.height > keep.width && keep : covers && (column ?? a);
    if (beside) {
      left = inX(beside.left - 4 - width);
      if (height > innerHeight - 16) maxHeight = peekHeight(el, innerHeight - 16);
    } else if (keep && top < keep.bottom && top + height > keep.top) {
      // Không đủ chỗ phía dưới (bị kẹp lên) hoặc mở ngay trong vùng cần tránh → lật lên trên vùng đó. Phía trên cũng
      // không đủ chỗ (điện thoại xoay ngang) → menu thấp lại trong phần trống phía trên (mục cuối còn thấy bị cắt khoảng
      // một nửa) và cuộn bên trong, không bao giờ đè vùng đó.
      const room = Math.max(0, keep.top - 4 - 8);
      if (height > room) maxHeight = peekHeight(el, room);
      top = keep.top - 4 - (maxHeight ?? height);
    }
    setPos({ left, top, maxHeight });
  }, [props.at, props.alignRight, props.keepClear, anchor]);

  // Focus mục đầu sau khi menu đã đặt chỗ (lúc đo còn `visibility: hidden` → chưa focus được).
  const placed = pos !== null;
  useEffect(() => {
    const el = ref.current;
    if (!placed || !el) return;
    const first = el.querySelector<HTMLButtonElement>("button:not(:disabled)");
    // Mọi mục đều tắt → focus chính menu để Esc / Tab vẫn đóng được.
    if (!first) {
      el.focus();
      return;
    }
    first.focus({ preventScroll: true });
    // Menu cuộn bên trong mà mục đó chưa hiện trọn: cuộn vừa đủ để nó hiện trọn và mục sau vẫn lộ một nửa (cuộn mặc định
    // của focus đặt nó sát mép dưới, menu lại trông như đã đủ mục).
    if (first.offsetTop + first.offsetHeight > el.scrollTop + el.clientHeight) {
      const next = first.nextElementSibling as HTMLElement | null;
      el.scrollTop = next ? next.offsetTop + next.offsetHeight / 2 - el.clientHeight : el.scrollHeight;
    }
  }, [placed]);

  useEffect(() => {
    const close = () => closeRef.current();
    // Bấm lại phần tử mở menu (nút ⋯) → để nút đó tự đóng menu, không đóng rồi mở lại ngay.
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchorRef.current?.contains(t)) close();
    };
    // Cuộn bên trong menu không đóng; cuộn cột trang / trang thì đóng (menu không còn khớp vị trí).
    const scroll = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    addEventListener("scroll", scroll, true);
    addEventListener("resize", close);
    addEventListener("blur", close);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      removeEventListener("scroll", scroll, true);
      removeEventListener("resize", close);
      removeEventListener("blur", close);
    };
  }, []);

  const move = (dir: 1 | -1 | "first" | "last") => {
    const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = dir === "first" ? 0 : dir === "last" ? items.length - 1 : (i + dir + items.length) % items.length;
    items[next]?.focus();
  };
  // Có mục bật/tắt → mọi mục chừa cột dấu ✓ để chữ thẳng hàng.
  const checkable = props.items.some((it) => it.checked !== undefined);
  const closeAndReturn = () => {
    onClose();
    if (anchor?.isConnected) anchor.focus();
  };

  return (
    <div
      ref={ref}
      className="cw-ctx-menu"
      role="menu"
      aria-label={props.label}
      tabIndex={-1}
      style={
        !pos
          ? { left: props.at.x, top: props.at.y, visibility: "hidden" }
          : { left: pos.left, top: pos.top, ...(pos.maxHeight !== undefined && scrollBox(pos.maxHeight)) }
      }
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") move(1);
        else if (e.key === "ArrowUp") move(-1);
        else if (e.key === "Home") move("first");
        else if (e.key === "End") move("last");
        else if (e.key === "Escape") closeAndReturn();
        else if (e.key === "Tab") {
          // Đóng menu, trả focus về phần tử mở rồi để Tab đi tiếp từ đó (không rơi về <body>).
          closeAndReturn();
          e.stopPropagation();
          return;
        } else {
          // Phím khác (Enter/Space bấm mục) giữ mặc định nhưng không tới phím tắt màn chương (←/→, V/T, Delete…).
          e.stopPropagation();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {props.items.map((it) => (
        <button
          key={it.label}
          type="button"
          {...(it.checked === undefined
            ? { role: "menuitem" }
            : { role: "menuitemcheckbox", "aria-checked": it.checked })}
          data-danger={it.danger || undefined}
          disabled={it.disabled}
          title={it.title}
          onClick={() => {
            closeAndReturn();
            it.run();
          }}
        >
          {checkable && <span className="cw-ctx-check">{it.checked && <CheckIcon size={14} />}</span>}
          {it.label}
        </button>
      ))}
    </div>
  );
}
