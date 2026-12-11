# fix-fe — tiến độ (11/12/2026, 10:55)

| Lỗi | Trạng thái | Commit | Test chứng minh (`e2e/chapter-editor.mobile.spec.ts`, project mobile) |
| --- | --- | --- | --- |
| B1 — chụm với ngón đầu trên khối kéo khối và lưu | Xong | a00dc75 | "phone: pinching with a finger on a block…" xanh; trên code cũ đỏ (scale 0,5345 thay vì 0,8701) |
| B2 — vùng chạm ≥ 44px ở 390×844, kể cả "Chưa lưu", ⋯ không bị ép | Xong | e1cb8b6 | `expectPhoneFits` trong test chính và bước "Chưa lưu" xanh; trên code cũ đỏ (15 phần tử nhỏ) |
| N1 — tấm trượt mở giữa lúc kéo khối | Xong | 07e5c62 | "phone: tap a block then drag it right away…" xanh; trên code cũ đỏ (tấm trượt mở ở 12/14 mẫu) |
| N2 — tooltip rail dùng `(any-hover: hover)` | Xong | d6649e7 | "rail tooltips show for any pointer that can hover…" xanh; trên code cũ đỏ; desktop `rail-text-export` xanh |
| N3 — ngón thứ ba | Xong (sửa nhỏ) | a00dc75 | "phone: a third finger is ignored…" xanh; trên code cũ đỏ (zoom nhảy 0,177 thay vì 0,531) |
| N4 — use-media đăng ký lại mỗi render, tấm trượt mất hiệu ứng | Xong | 5ea3470 | `use-media.test.ts` xanh; "phone: a sheet closed in the middle of a drag…" xanh, trên code cũ đỏ (`transition: none`) |

Test: 1087a74.

## Đã chạy

- Spec mobile màn chương: 8/8 xanh, chạy sau thay đổi cuối cùng.
- Desktop (editor, block-panel, chapter-topbar, chapter-tools, rail-text-export, proofread, trim-*, draft-wheel-flip): 71 xanh. Riêng `block-panel:317` đỏ, lỗi này đã đỏ sẵn trên main (issue #7). Lần chạy này diễn ra trước thay đổi cuối: chuyển phát hiện chụm sang `targetTouches` của canvas. Thay đổi đó chỉ áp dụng cho sự kiện chạm, nên desktop dùng chuột không bị ảnh hưởng.

## Kết thúc

Đã xong. Toàn bộ project mobile 17/17 xanh. Desktop chạy lại `editor` và `block-panel`: 43 xanh, chỉ `block-panel:317` đỏ, lỗi này đã đỏ sẵn trên main. Báo cáo cuối: `fix-fe-261211-1057-frontend-review-fixes.md`.
