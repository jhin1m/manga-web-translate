# Phase 2 — Responsive các màn ngoài editor (trừ màn đăng nhập)

## Mục tiêu

Mọi màn ngoài màn chương/editor dùng tốt ở điện thoại 390×844 cảm ứng và tablet. Desktop (≥ 1200px) giữ nguyên.

## Phạm vi màn

Khung app (`apps/web/src/app/**`: app shell, drawer, điều hướng), trang chủ / thư viện / lưới bìa
(`features/home`), series (`features/series`), tải chương lên (`features/upload`), cài đặt và quản trị
(`routes/settings.tsx`, `features/admin`, `features/pipeline`, `features/fonts`, `features/glossary`), thông báo cập
nhật (`features/update`). Màn đăng nhập đã thuộc phase khác — không đụng.

## Hướng thiết kế

- Breakpoint: điện thoại `max-width: 767px`, tablet `768px–1199px`.
- Điện thoại: một cột; điều hướng/sidebar thành drawer hoặc thanh trên gọn; bảng nhiều cột thành danh sách thẻ hoặc
  cuộn ngang **bên trong** khung bảng (trang không được cuộn ngang); vùng chạm ≥ 44px; menu chuột phải hay hover-only
  phải có đường thay thế bằng chạm (nút ⋯ hoặc nhấn giữ).
- Kéo-thả thư mục/tệp để tải lên phải có nút chọn tệp thay thế dùng được trên điện thoại.
- Đọc `docs/design-guidelines.md` trước; thêm mục "Responsive" ngắn vào đó ghi breakpoint và các quy ước trên.

## File được sửa

`apps/web/src/app/**`, `apps/web/src/styles/**`, `apps/web/src/routes/settings.tsx`, `apps/web/src/features/{home,
series,upload,admin,pipeline,fonts,glossary,update}/**`, key i18n của các màn này trong
`apps/web/src/i18n/messages/{vi,en}.json`, spec mới `apps/web/e2e/*.mobile.spec.ts` cho các màn này,
`docs/design-guidelines.md`.

## Không được sửa

`apps/web/src/routes/login.tsx`, `apps/web/src/features/{chapter,editor}/**`, `apps/api/**`, `worker/**`,
`apps/web/playwright.config.ts`. Nếu đổi `tokens.css` hay `app-shell.css` ảnh hưởng màn chương thì ghi rõ trong báo cáo.

## Kiểm tra (Done)

1. Spec mobile phủ: thư viện (lưới bìa, tạo series) → trang series (danh sách chương, thao tác sửa/xoá) → tải chương
   lên bằng nút chọn tệp → cài đặt (từng nhóm, gồm Font) → trang quản trị nếu là admin. Kiểm không cuộn ngang ở mỗi màn
   (`document.documentElement.scrollWidth <= window.innerWidth`).
2. E2E desktop của các màn này vẫn xanh (`routes`, `series-manage`, `series-auto-memory`, `list-sort-view`,
   `upload-chapter`, `admin-settings`, `pipeline-settings`, `fonts`, `settings-language`, `update-notice`,
   `i18n-en-smoke`).
3. Unit test web, typecheck web, `pnpm biome check apps/web` xanh.
4. Ảnh chụp điện thoại + tablet của từng màn lưu vào `plans/261211-0042-beta-prep-responsive-modal/screenshots/` và tự
   soát bằng mắt.
