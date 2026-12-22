/**
 * Media query theo dõi được trong React (đổi cỡ cửa sổ, xoay máy → render lại). Breakpoint trùng CSS của màn chương:
 * điện thoại ≤ 767px, tablet 768–1199px, desktop ≥ 1200px giữ bố cục gốc.
 */
import { useSyncExternalStore } from "react";

export const PHONE_QUERY = "(max-width: 767px)";
export const TABLET_QUERY = "(min-width: 768px) and (max-width: 1199px)";
/** Màn cảm ứng là con trỏ chính (ngón tay): vùng chạm phải to hơn chuột. */
export const COARSE_QUERY = "(pointer: coarse)";
/**
 * Điện thoại hoặc máy có màn cảm ứng ở mọi bề ngang: điện thoại lớn xoay ngang, tablet, và laptop màn cảm ứng — con trỏ
 * chính của nó là chuột nên phải hỏi `any-pointer`. Chrome / Edge chỉ khớp khi máy có màn cảm ứng;
 * Firefox trên Windows có thể tính cả bút vẽ (bảng vẽ), nên máy dùng chuột + bảng vẽ ở đó có thể thấy kiểu cảm ứng.
 * Trùng quy tắc trong `chapter-workspace.css`.
 */
export const TOUCH_QUERY = `${PHONE_QUERY}, (any-pointer: coarse)`;

/** `matchMedia` không có (môi trường test không DOM) → coi như không khớp. */
export const matches = (query: string) => typeof matchMedia === "function" && matchMedia(query).matches;

/**
 * Hàm đăng ký theo từng query, giữ nguyên qua các lần render: `useSyncExternalStore` nhận hàm mới thì huỷ rồi đăng ký lại
 * (và tạo `matchMedia` mới) mỗi lần render — canvas render lại theo từng khung kéo / chụm.
 */
const subscribers = new Map<string, (onChange: () => void) => () => void>();
export const mediaSubscriber = (query: string) => {
  let sub = subscribers.get(query);
  if (!sub) {
    sub = (onChange) => {
      if (typeof matchMedia !== "function") return () => {};
      const m = matchMedia(query);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    };
    subscribers.set(query, sub);
  }
  return sub;
};

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    mediaSubscriber(query),
    () => matches(query),
    () => false,
  );
}

/** Màn điện thoại: thanh công cụ ở đáy, panel thành tấm trượt từ dưới lên. */
export const usePhone = () => useMedia(PHONE_QUERY);
/** Có thể bấm bằng ngón tay: vùng chạm 44px, menu không che nút mở nó, chặn chạm ma. */
export const useTouch = () => useMedia(TOUCH_QUERY);
