# Phase 3 — Responsive màn chương + editor (điện thoại và tablet, cảm ứng)

## Mục tiêu

Người dùng beta mở màn chương trên điện thoại vẫn làm được trọn luồng: xem trang, chạy dịch, sửa chữ, chỉnh khối chữ,
dùng các công cụ, xuất file. Desktop (≥ 1200px) giữ nguyên như hiện tại.

## Bối cảnh

- Màn chương nằm ở `apps/web/src/features/chapter/` (thanh trên `chapter-topbar.tsx`, cụm Chạy `run-control.tsx`,
  rail công cụ trái `tool-rail.tsx`, panel `tool-panels.tsx` / `context-panel.tsx`, cột trang `page-rail.tsx`, canvas
  Konva trong `features/editor/` và `canvas-controls.tsx`). CSS chính: `chapter-workspace.css`, `editor.css`.
- Thiết kế hiện tại theo màn ≥ 24": rail trái + panel 560px + canvas + cột trang. Đọc `docs/editor.md` và
  `docs/design-guidelines.md` trước khi đổi.
- Nguyên tắc UX của dự án: tính năng chính đặt trên rail + 1 panel, ẩn theo ngữ cảnh; không có thao tác chỉ làm được
  bằng chuột phải (menu chuột phải phải có đường thay thế bằng chạm, ví dụ nhấn giữ hoặc nút).

## Hướng thiết kế đã chốt (điện thoại, `max-width: 767px`)

- Canvas chiếm toàn bộ phần giữa. Chụm 2 ngón để zoom, kéo 2 ngón (hoặc kéo 1 ngón khi không chạm khối) để di chuyển.
- Rail công cụ trái thành thanh công cụ ở đáy màn. Panel bên phải thành tấm trượt từ dưới lên (bottom sheet), có nút
  đóng và có thể kéo xuống để đóng.
- Cột trang thành dải ảnh nhỏ cuộn ngang, hoặc một nút mở danh sách trang dạng tấm trượt. Tự chọn cách gọn hơn.
- Thanh trên gọn lại: quay lại, tên chương rút gọn, cụm Chạy, nút ⋯ chứa phần còn lại (Xuất, Hoạt động, Phím tắt…).
- Chạm khối chữ để chọn, kéo để di chuyển, tay nắm đổi cỡ đủ lớn để chạm. Sửa chữ mở ô nhập có bàn phím ảo không che
  nội dung đang sửa.
- Công cụ vẽ (cọ tẩy, mask…) dùng được bằng 1 ngón (pointer events), không cần chuột.
- Tablet (`768px–1199px`): giữ rail trái, panel thu gọn hoặc nổi đè lên canvas, cột trang có thể ẩn. Không vỡ bố cục.

## File được sửa

`apps/web/src/features/chapter/**`, `apps/web/src/features/editor/**`, các key i18n của hai feature này trong
`apps/web/src/i18n/messages/{vi,en}.json`, spec e2e mới `apps/web/e2e/*.mobile.spec.ts` cho màn chương/editor,
`docs/editor.md` (mục responsive).

## Không được sửa

`apps/web/src/app/**`, `apps/web/src/styles/tokens.css`, `apps/web/src/routes/**`, các feature khác, `apps/api/**`,
`worker/**`, `apps/web/playwright.config.ts`. Cần token hay biến CSS dùng chung thì khai báo cục bộ trong CSS của
feature và ghi lại trong báo cáo để điều phối gộp sau.

## Kiểm tra (Done)

1. Spec mobile (390×844, cảm ứng) phủ luồng: mở chương có trang (dùng seed/fake worker sẵn có trong `apps/web/e2e/`) →
   chạy dịch → chọn khối bằng chạm → sửa chữ → kéo di chuyển khối → đổi cỡ → mở từng công cụ trên thanh đáy → xuất.
   Kiểm không cuộn ngang ở mọi bước.
2. Toàn bộ e2e desktop của màn chương/editor vẫn xanh (`editor`, `block-panel`, `chapter-topbar`, `chapter-tools`,
   `rail-text-export`, `proofread`, `trim-*`, `draft-wheel-flip`, `full-flow`, `click-budget`), trừ lỗi có sẵn
   `block-panel.spec.ts:317`.
3. Unit test web, typecheck web, `pnpm biome check apps/web` xanh.
4. Ảnh chụp màn hình điện thoại (màn chính, tấm trượt panel, đang sửa chữ) và tablet lưu vào
   `plans/261211-0042-beta-prep-responsive-modal/screenshots/` và tự soát bằng mắt.
