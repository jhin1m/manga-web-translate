/**
 * Chặn chạm ma trên nút ⋯ của dải ảnh nhỏ (máy cảm ứng). Nút hiện cạnh ảnh vừa mở và đẩy các ảnh nhỏ phía sau dời đi,
 * nên nó có thể nằm đúng chỗ ngón tay vừa chạm: lần chạm kế tiếp (chạm đúp, chạm ba) nhắm vào ảnh nhỏ cũ chứ không phải
 * nút. Bấm bằng ngón / chuột trong `TAP_SETTLE_MS` sau khi nút vừa hiện hoặc vừa dời chỗ thì bỏ qua; bấm bằng bàn phím
 * (Enter / Space, `detail === 0`) không bị chặn.
 */
import { type MouseEvent, useCallback, useLayoutEffect, useRef } from "react";

export const TAP_SETTLE_MS = 400;

/** Vị trí trong bố cục: toạ độ trên màn cộng phần đã cuộn của mọi phần tử cha, nên cuộn dải ảnh không tính là dời chỗ. */
const layoutAt = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  let x = r.left;
  let y = r.top;
  for (let n = el.parentElement; n; n = n.parentElement) {
    x += n.scrollLeft;
    y += n.scrollTop;
  }
  return `${Math.round(x)},${Math.round(y)}`;
};

/**
 * Một nút được canh tại một thời điểm (gắn `ref` vào nút ⋯ đang hiện). `enabled` = false (máy chỉ có chuột) thì không
 * chặn gì và không đo.
 */
export function useTapGuard(enabled: boolean) {
  const node = useRef<HTMLElement | null>(null);
  const at = useRef("");
  const since = useRef(Number.NEGATIVE_INFINITY);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  // Nút vừa gắn vào DOM (đổi ảnh đang mở) → bắt đầu đếm.
  const ref = useCallback((el: HTMLElement | null) => {
    node.current = el;
    if (!el || !enabledRef.current) return;
    at.current = layoutAt(el);
    since.current = performance.now();
  }, []);

  // Mỗi lần dải vẽ lại (đổi thứ tự, đầu dải đổi chữ…): nút dời chỗ → đếm lại từ lúc này.
  useLayoutEffect(() => {
    const el = node.current;
    if (!enabled || !el) return;
    const now = layoutAt(el);
    if (now === at.current) return;
    at.current = now;
    since.current = performance.now();
  });

  /**
   * true = lần bấm này rơi vào nút vừa hiện / vừa dời chỗ, bỏ qua. Tính theo lúc chạm (`timeStamp`), không theo lúc xử lý
   * (luồng chính bận thì xử lý trễ); `min` với `performance.now()` phòng trình duyệt cũ trả `timeStamp` theo epoch.
   */
  const ignore = (e: MouseEvent) =>
    enabled && e.detail > 0 && Math.min(e.timeStamp, performance.now()) - since.current < TAP_SETTLE_MS;
  return { ref, ignore };
}
