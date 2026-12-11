/**
 * Media query theo dõi được trong React (đổi cỡ cửa sổ, xoay máy → render lại). Breakpoint trùng CSS của màn chương:
 * điện thoại ≤ 767px, tablet 768–1199px, desktop ≥ 1200px giữ bố cục gốc.
 */
import { useSyncExternalStore } from "react";

export const PHONE_QUERY = "(max-width: 767px)";
export const TABLET_QUERY = "(min-width: 768px) and (max-width: 1199px)";
/** Màn cảm ứng là con trỏ chính (ngón tay): vùng chạm phải to hơn chuột. */
export const COARSE_QUERY = "(pointer: coarse)";

/** `matchMedia` không có (môi trường test không DOM) → coi như không khớp. */
export const matches = (query: string) => typeof matchMedia === "function" && matchMedia(query).matches;

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof matchMedia !== "function") return () => {};
      const m = matchMedia(query);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => matches(query),
    () => false,
  );
}

/** Màn điện thoại: thanh công cụ ở đáy, panel thành tấm trượt từ dưới lên. */
export const usePhone = () => useMedia(PHONE_QUERY);
