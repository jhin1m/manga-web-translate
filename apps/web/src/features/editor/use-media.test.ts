import { afterEach, describe, expect, it, vi } from "vitest";
import { COARSE_QUERY, mediaSubscriber, PHONE_QUERY } from "./use-media.ts";

/**
 * `useSyncExternalStore` huỷ rồi đăng ký lại mỗi khi hàm đăng ký đổi giữa hai lần render: hàm theo query phải giữ nguyên
 * để canvas (render lại theo từng khung kéo / chụm) không tạo `matchMedia` mới mỗi lần.
 */
describe("media query subscription", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hands React the same subscribe function for a query on every render", () => {
    expect(mediaSubscriber(PHONE_QUERY)).toBe(mediaSubscriber(PHONE_QUERY));
    expect(mediaSubscriber(COARSE_QUERY)).toBe(mediaSubscriber(COARSE_QUERY));
    expect(mediaSubscriber(PHONE_QUERY)).not.toBe(mediaSubscriber(COARSE_QUERY));
  });

  it("listens to that query's changes and stops on unsubscribe", () => {
    const add = vi.fn();
    const remove = vi.fn();
    const matchMedia = vi.fn(() => ({ matches: false, addEventListener: add, removeEventListener: remove }));
    vi.stubGlobal("matchMedia", matchMedia);
    const onChange = () => {};
    const unsubscribe = mediaSubscriber(PHONE_QUERY)(onChange);
    expect(matchMedia).toHaveBeenCalledExactlyOnceWith(PHONE_QUERY);
    expect(add).toHaveBeenCalledWith("change", onChange);
    unsubscribe();
    expect(remove).toHaveBeenCalledWith("change", onChange);
  });
});
