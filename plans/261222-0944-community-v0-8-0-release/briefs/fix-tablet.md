# Brief: fix-tablet (issue #9)

Đọc trước: `briefs/rules.md` cùng thư mục, `gh issue view 9`, `docs/editor.md` (mục điện thoại / tablet), và
`docs/design-guidelines.md`.

- Worktree: `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-wt/fix-tablet`, nhánh `fix/tablet-touch-menu`
  (đã tạo từ `main` = `c85661f`).
- Được sửa: `apps/web/src/features/chapter/context-menu.tsx` và component dải trang / nút ⋯ liên quan,
  `apps/web/e2e/chapter-editor.mobile.spec.ts` (hoặc một spec mới cho tablet cảm ứng), `docs/editor.md`.
  Không sửa `apps/web/e2e/block-panel.spec.ts`, `click-budget.spec.ts`, `full-flow.spec.ts`, `upload-chapter.spec.ts`
  (pane khác đang sửa).

## Lỗi

Điện thoại lớn xoay ngang rộng ≥ 768px (932×430, 844×390) dùng bố cục tablet. Trên màn chương đã dịch, menu ⋯ của trang
thấp nhất trong dải trang không đủ chỗ phía dưới nên bị kẹp lên và đè chính nút ⋯. Chạm ⋯ lần nữa (cách đóng menu tự
nhiên) trúng "Dịch lại trang n" và gửi `POST /translate`, tốn lượt AI. Ở bố cục này mục menu cao 32px, nút ⋯ cao 24px dù
là máy cảm ứng.

Trên điện thoại (≤ 767px) đã có quy tắc: menu mở phía trên dải, giới hạn chiều cao, cuộn bên trong, mục cuối bị cắt nửa
để báo còn cuộn, chặn chạm ma 400ms. Xem `git log --oneline -8 -- apps/web/src/features/chapter/context-menu.tsx`.

## Mục tiêu

- Menu không bao giờ che nút đã mở nó, ở bố cục tablet khi thiết bị cảm ứng (`pointer: coarse`). Dùng lại quy tắc của
  điện thoại nếu hợp, đừng viết logic định vị thứ hai.
- Mục menu và nút ⋯ cao tối thiểu 44px trên thiết bị cảm ứng.
- Desktop (chuột, `pointer: fine`) giữ nguyên kích thước và vị trí.

## Done

- E2E mới ở 932×430 và 844×390 với `isMobile` + `hasTouch`: mở ⋯ của trang cuối, chạm ⋯ lần nữa, kiểm không có request
  ghi (`POST`/`PUT`/`PATCH`/`DELETE`) và hộp menu không giao với nút ⋯; kiểm chiều cao vùng chạm ≥ 44px. Test đỏ trên
  code cũ (ghi bằng chứng), xanh trên code mới.
- Các spec mobile hiện có và spec desktop đụng menu (`chapter-tools.spec.ts`, `editor.spec.ts`, ...) vẫn xanh.
- `pnpm typecheck`, `pnpm lint`, unit test web liên quan xanh. Cập nhật `docs/editor.md`.
- Chụp ảnh trước / sau ở 932×430 vào `reports/fix-tablet-shots/` để điều phối xem.
- PR vào `main` với `Closes #9`, label `in review`. Báo cáo: `reports/fix-tablet-report.md`.
