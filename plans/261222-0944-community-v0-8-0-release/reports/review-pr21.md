# Review PR #21: chữ trong popover Chạy xuống dòng (nhánh fix/run-popover-wrap, commit 1a1ee52)

Ngày 22/12/2026 (Asia/Saigon).

## Kết luận
Không có gì chặn merge. Không tìm thấy lỗi nào do PR này gây ra.

## Đã kiểm
1. Phạm vi CSS: `.cw-run-row` và `.cw-run-value` chỉ được dùng trong `apps/web/src/features/chapter/run-control.tsx`, mọi chỗ dùng đều nằm trong `.cw-run-pop`. Không CSS nào khác tham chiếu hai class này. Nút và hàng ở nơi khác không đổi.
2. Bố cục: đo và xem ảnh ở 320, 390, 768, 1280 px, tiếng Anh và tiếng Việt, với model id dài không dấu cách.
   - Không phần tử nào lọt ra ngoài popover; `scrollWidth == clientWidth`.
   - Dấu tích (rộng 14px), badge `✓ 2/2`, chevron 16px và giá trị canh phải vẫn thẳng hàng.
   - Tiêu đề hàng vẫn một dòng. Model id được ngắt dòng, ở 320px thành 4 dòng (chấp nhận được).
3. E2E `apps/web/e2e/run-popover.spec.ts`:
   - CSS mới: 6/6 đạt.
   - CSS của `origin/main`: 6/6 trượt, đúng lỗi tràn khung (ví dụ `.cw-run-value 466 > 187`, `.cw-run-redo 665 > 330`).
   - Chạy trong project `desktop` (`testIgnore` chỉ loại `*.mobile.spec.ts`); ba cỡ màn đặt bằng `test.use`.
   - Rò trạng thái: chạy `run-popover`, các spec `series-*`, `settings-*`, `signup`, `touch-laptop`, `trim-*`, `typeset-parity`, `update-notice`, `upload-chapter` và toàn bộ project `mobile`: 84/84 đạt. `page.route` chỉ gắn với page của từng test. 12 chương để lại trong series seed không làm hỏng spec nào đã chạy. Số chương 9600-9615 không trùng spec khác.
   - Biome sạch trên hai file đổi.

## Ngoài phạm vi PR (lỗi có sẵn, không chặn)
- `apps/web/src/features/chapter/run-control.css:8-25`: khi tên model dài, icon robot và mũi tên trên nút mở popover (desktop/tablet) bị flex co lại, chỉ còn vài pixel.
  - Bằng chứng: ảnh chụp 1280px với model id dài trong e2e.
  - Cách sửa: thêm `.cw-run-model svg { flex: none; }`.

## Giới hạn
- Chỉ chạy Chromium; không thử Firefox hay Safari.
- E2E chạy một lượt, chưa chạy lặp để đo độ chập chờn.
- Không chạy lại các spec đứng trước `run-popover`.

Status: DONE
Summary: PR #21 sửa đúng lỗi chữ bị cắt, CSS chỉ ảnh hưởng popover Chạy, e2e trượt trên CSS cũ và đạt trên CSS mới; không có gì chặn merge.
