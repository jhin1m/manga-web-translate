# Brief: fix-popover

Đọc trước: `briefs/rules.md` cùng thư mục, và mục "Lỗi giao diện" trong `reports/release-rc-report.md`.

- Worktree: `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-wt/fix-popover`, nhánh `fix/run-popover-wrap`
  (từ `main` = `2b8dc9b`).
- Được sửa: CSS và component của popover cụm Chạy (`apps/web/src/features/chapter/`, tìm `.cw-run-text`), e2e liên quan.

## Lỗi

Popover cụm Chạy, màn **Steps**, giao diện English: mô tả của "Retranslate" và "Rescan from scratch" bị cắt ngang ở mép
phải, không có "…". Nội dung rộng 397px và 413px trong khung 290px vì chữ kế thừa `white-space: nowrap`. Tiếng Việt vừa
đủ nên không lộ.

## Done

- Mô tả trong popover xuống dòng gọn trong khung ở cả English và Tiếng Việt, ở desktop, tablet và điện thoại; nhãn và nút
  không vỡ bố cục. Kiểm mọi màn của popover (chính, Steps, Model, Language), không chỉ hai mục trên.
- E2E (desktop, giao diện English) kiểm không phần tử chữ nào trong popover tràn khung (`scrollWidth <= clientWidth`), đỏ
  trên code cũ, xanh trên code mới. Chạy thêm spec cụm Chạy hiện có và `i18n-en-smoke` qua khoá.
- Ảnh trước / sau ở `reports/fix-popover-shots/`.
- `pnpm typecheck`, `pnpm lint` sạch. PR vào `main`, `Part of #11`, label `in review`. Báo cáo `reports/fix-popover-report.md`.
