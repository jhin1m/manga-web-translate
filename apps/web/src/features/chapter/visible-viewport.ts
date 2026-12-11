/**
 * Phần cửa sổ thật sự nhìn thấy khi bàn phím ảo mở (điện thoại, tablet): trình duyệt chỉ thu `visualViewport`, còn
 * màn chương `position: fixed` vẫn cao bằng cả cửa sổ → ô đang sửa, tấm trượt, thanh công cụ nằm dưới bàn phím. Hook
 * đặt biến CSS trên gốc màn chương để nó co đúng về phần còn thấy (`chapter-workspace.css`):
 * `--cw-vv-top` / `--cw-kb` = phần bị che ở trên / dưới, `--cw-vh` = chiều cao còn thấy, `data-kb` khi bàn phím mở.
 */
import { type RefObject, useEffect } from "react";

export type VisualViewportLike = { height: number; offsetTop: number; scale: number };
export type VisibleBox = { top: number; bottom: number; height: number };

/** Dưới mức này coi là thanh công cụ trình duyệt co giãn chứ không phải bàn phím (px). */
export const KEYBOARD_MIN = 120;

/**
 * Phần còn thấy của cửa sổ cao `innerHeight`. Người dùng phóng to cả trang (chụm ngoài canvas, scale ≠ 1) thì
 * `visualViewport` cũng nhỏ đi nhưng không phải bàn phím → giữ nguyên cả cửa sổ.
 */
export function visibleBox(innerHeight: number, vv: VisualViewportLike | null | undefined): VisibleBox {
  if (!vv || innerHeight <= 0 || Math.abs(vv.scale - 1) > 0.01) return { top: 0, bottom: 0, height: innerHeight };
  const top = Math.min(innerHeight, Math.max(0, Math.round(vv.offsetTop)));
  const height = Math.max(0, Math.min(Math.round(vv.height), innerHeight - top));
  return { top, bottom: innerHeight - top - height, height };
}

export function useVisibleViewport(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = typeof visualViewport === "undefined" ? null : visualViewport;
    const apply = () => {
      const el = root.current;
      if (!el) return;
      const b = visibleBox(innerHeight, vv);
      el.style.setProperty("--cw-vv-top", `${b.top}px`);
      el.style.setProperty("--cw-kb", `${b.bottom}px`);
      el.style.setProperty("--cw-vh", `${b.height}px`);
      if (b.bottom >= KEYBOARD_MIN) el.dataset.kb = "";
      else delete el.dataset.kb;
    };
    apply();
    vv?.addEventListener("resize", apply);
    vv?.addEventListener("scroll", apply);
    addEventListener("resize", apply);
    return () => {
      vv?.removeEventListener("resize", apply);
      vv?.removeEventListener("scroll", apply);
      removeEventListener("resize", apply);
    };
  }, [root]);
}
