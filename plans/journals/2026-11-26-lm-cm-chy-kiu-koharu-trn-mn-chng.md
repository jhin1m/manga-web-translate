---
title: Làm cụm Chạy kiểu Koharu trên màn chương
date: 2026-11-26
summary: "Thay nút chính + menu ⋯ bằng [model ▾][▶ Chạy] có popover Phạm vi/Bước/Model/Ngôn ngữ; Xuất tách nút riêng; review bắt 3 lỗi đã sửa"
---

# Làm cụm Chạy kiểu Koharu trên màn chương

## Đã làm

Đã làm xong plan `261126-1629-chapter-run-control-redesign`, chưa commit.

- **Cụm Chạy (`[model ▾][▶ Chạy]`):** `run-options.ts` là hàm thuần, ánh xạ Phạm vi × Bước sang API.
  - Chạy tiếp ưu tiên `retry-failed`, rồi `translate-prepared`, rồi `translate` kèm id các trang còn thiếu.
  - Dịch lại dùng `translate`; Quét lại dùng `rescan`, bỏ qua trang đã tẩy chữ tay.
- **Popover:** nằm trong `run-control.tsx`, có màn Bước 4 dòng giống Koharu. Màn Ngôn ngữ dùng lại `LangForm`. Màn Model chỉ để xem.
- **Backend:** API tiến độ thêm cờ chỉ đọc `manual_cleanup`. Cờ này dùng chung predicate `hasManualCleanup` với `rescanPages`, để hai chỗ không lệch nhau.
- **Thanh trên:**
  - Xuất thành nút riêng. Khi chương xong, Xuất là nút màu nhấn và Chạy lùi thành nút phụ.
  - Menu ⋯ chỉ còn Hoạt động và Phím tắt.
  - Chia đôi chuyển vào `Gốc ▾`.
- **Workspace:** mọi đường chạy gộp vào một nhánh mutation `{ run, scope }`. Các đường đó là cụm Chạy, nút "Dịch N trang", menu trang và Chạy lại trong Hoạt động.

## Review bắt được (đã sửa)

1. Dịch lại cả chương không gửi id. Server khi đó lấy cả trang chưa OCR và trả 409 `page_not_prepared`. Giờ chỉ bỏ id khi mọi trang đều sẵn sàng.
2. Phím trong popover lọt xuống phím tắt màn chương: ←/→ đổi trang, Delete xoá khối. Đã thêm `stopPropagation` như `ContextMenu` đang làm.
3. `translateSelected` phụ thuộc vào mảng mới tạo mỗi render, nên `PageRail` (memo) render lại mỗi lần gõ. Đã đổi sang phụ thuộc `selectedKey`.

## Bằng chứng

- Web: 648 unit test qua; typecheck và biome sạch.
- E2e: `i18n-en-smoke`, `chapter-topbar` và `upload-chapter` qua. Đã cập nhật các e2e bám menu cũ: editor, block-panel, rail-text-export, upload-chapter.
- `block-panel.spec.ts:317` (nhấp đúp khi panel thu) hỏng cả trên code gốc, nên là lỗi có từ trước.

## Việc tiếp

- Commit khi user đồng ý.
- Soát bằng mắt bản tiếng Anh.
- Thử trên dữ liệu thật: chương có trang lỗi, chương thiếu trang, và Quét lại khi có trang đã tẩy tay.
- Cân nhắc có nên tắt nút Chạy khi tab đang `loading` hoặc `recovery` không. Hiện nút dùng lại `retranslateOff`.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
