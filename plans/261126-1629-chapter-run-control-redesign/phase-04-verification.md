---
phase: 4
title: "Phase 4: verification"
status: done
priority: P1
effort: "2h"
dependencies: [3]
---

# Phase 4: Kiểm tra

## Goal

Chứng minh cụm mới chạy đúng trên app thật ở cả en và vi, không làm hỏng luồng cũ. Mức kiểm theo loại thay đổi: đây là thay đổi UI, nên chạy gate nhanh + soát bằng mắt, không cần build image hay smoke release.

## Tasks

1. Gate tuần tự, ưu tiên nhẹ CPU (`nice`):
   - `pnpm --filter @mtl/web typecheck`
   - `pnpm --filter @mtl/web test`
   - `pnpm biome check apps/web`
2. E2e liên quan: `pnpm --filter @mtl/web e2e -- e2e/i18n-en-smoke.spec.ts` (nút "Translate chapter" vẫn tìm thấy).
3. Soát bằng mắt trên app dev (dùng lại dev server đang chạy nếu có; không mở trùng cổng), ở chế độ sáng, ngôn ngữ en và vi:
   - Chương nháp có ảnh: nút "Dịch chương". Phạm vi chỉ có "Cả chương"; bỏ tick Dịch ở màn Bước thì nút thành "Chỉ xoá chữ + OCR" và chương dừng ở Chờ dịch.
   - Chương `review`/`done`: Xuất là nút chính. Chạy "Dịch lại" với Phạm vi cả chương, trang đang mở, và 2 trang đang chọn (chọn bằng ⌘-click ở cột trang).
   - Màn Bước hiện đúng ✓/○/✕ và số đếm khi đổi phạm vi (cả chương ↔ trang đang mở ↔ 2 trang đã chọn). <!-- Updated: Validation Session 1 -->
   - Chương có vài trang chưa dịch: Chạy tiếp ghi "Dịch N trang còn thiếu" và chỉ dịch đúng các trang đó.
   - Chương có trang lỗi: Chạy tiếp ghi "Chạy lại N trang lỗi".
   - "Quét lại từ đầu" cả chương khi có một trang đã tẩy tay: trang đó bị bỏ qua, dòng mô tả báo số trang bỏ qua, các trang còn lại chạy.
   - Mọi bước đã xong: nút Chạy tắt và có tooltip.
   - Đang chạy: nút thành Huỷ; popover bị tắt.
   - Màn Model hiện đúng model bước dịch; màn Ngôn ngữ đổi được ngôn ngữ đích.
   - Menu `⋯` chỉ còn 2 mục. `Original ▾` → Chia đôi bật/tắt được. Phím `\`, giữ `O` và `?` đều chạy.
   - Bàn phím: Tab tới nút, Enter mở, mũi tên/Tab trong popover, Esc lùi màn con rồi đóng.
4. Chụp ảnh trước/sau, gửi user.
5. Ghi báo cáo vào `plans/reports/tester-261126-*-chapter-run-control.md`.

## Verification

- Tất cả lệnh ở bước 1–2 trả 0; danh sách ở bước 3 đều đạt, hoặc báo rõ mục nào chưa đạt và vì sao.
