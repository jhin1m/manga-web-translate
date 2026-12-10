---
phase: 2
title: "Phase 2: run-control-popover"
status: done
priority: P1
effort: "4h"
dependencies: [1]
---

# Phase 2: Component cụm Chạy + popover

## Goal

Làm component `RunControl`: nút `[🤖 <model> ▾]` mở popover, nút `[▶ <nhãn>]` chạy lựa chọn hiện tại. Popover có màn chính 4 dòng (Phạm vi / Bước / Model / Ngôn ngữ, mỗi dòng có giá trị và `›`) và các màn con kèm nút `‹` quay lại, giống ảnh Koharu.

## Files

- Create: `apps/web/src/features/chapter/run-control.tsx`
- Create: `apps/web/src/features/chapter/run-control.css` (hoặc thêm vào `chapter-workspace.css` nếu repo không tách CSS theo component; theo `export-panel.css` thì tách được)
- Modify: `apps/web/src/features/chapter/chapter-meta-popover.tsx`: export `LangForm` để dùng lại
- Modify: `apps/web/src/features/chapter/tool-icons.tsx`: thêm icon robot/play/chevron nếu chưa có

## Hành vi

- **Màn chính:**
  - **Phạm vi:** giá trị là tên phạm vi, VD "Cả chương", "Trang 5", "3 trang đã chọn".
  - **Bước:** giá trị là tên bước.
  - **Model:** giá trị là model của bước dịch (xem dưới).
  - **Ngôn ngữ:** giá trị là `pairLabel(series)`.
  - Dưới đường kẻ có link "⚙ Cài đặt pipeline" tới `/settings?section=pipeline` (ẩn khi không có quyền).
- **Màn Phạm vi:** mỗi lựa chọn có tiêu đề + dòng mô tả và dấu ✓ ở lựa chọn đang chọn. Lựa chọn bị tắt có `aria-disabled` và `title` là lý do. Chọn xong thì quay về màn chính (không đóng popover).
- **Màn Bước** (giống ảnh Koharu): <!-- Updated: Validation Session 1 - 4 bước + Chạy tiếp / Làm lại -->
  - 4 dòng: Phát hiện chữ / Đọc chữ (OCR) / Xoá chữ / Dịch. Mỗi dòng có tiêu đề + mô tả, và bên phải là trạng thái theo phạm vi đang chọn (✓/○/✕/⟳ + `done/tổng` từ `stageStates`). Dòng 1–3 có dấu nối nhỏ cho biết chúng chạy chung.
  - Dòng Dịch là ô tick chỉ ở chương nháp (bỏ tick = chỉ xoá chữ + OCR); ở trạng thái khác chỉ để xem.
  - Phần "Làm lại bước đã xong" có 2 lựa chọn dạng radio, bấm lại thì bỏ chọn để về Chạy tiếp: "Dịch lại" và "Quét lại từ đầu". Mỗi lựa chọn có mô tả; "Quét lại từ đầu" ghi số trang đã tẩy tay sẽ bị bỏ qua.
  - Dưới cùng là dòng tóm tắt "Chạy = <runLabel>" để người dùng biết bấm Chạy sẽ làm gì.
  - Dòng "Bước" ở màn chính hiện chế độ: "Chạy tiếp", "Dịch lại" hoặc "Quét lại từ đầu".
- **Màn Model:** chỉ để xem. Liệt kê model các bước AI đang dùng (OCR AI nếu có, Dịch, Hiệu đính) theo `slots` + `autoSlotModel` từ `@mtl/shared`, kèm link Cài đặt. Dữ liệu từ `useQuery({ queryKey: adminSettingsKey, ... })`, dùng lại fetcher có sẵn trong `features/admin/api.ts`. Lỗi 403 thì hiện "Auto" và ẩn link. Đang tải thì hiện "…".
- **Màn Ngôn ngữ:** render `LangForm` (series) ngay trong popover. Lưu xong thì quay về màn chính.
- **Nút Chạy:**
  - Nhãn lấy từ `runLabel`, gọi `onRun(toRequest(...))`.
  - Bị tắt khi đang gửi (`pending`), khi chỉ xem vì khoá (dùng lại lý do như `retranslateOff` trong workspace), hoặc khi tổ hợp hiện tại không hợp lệ.
  - Prop `emphasis: "primary" | "secondary"` chọn class `btn-primary` hoặc nút phụ.
- **Truy cập bàn phím:** popover là `role="dialog"` có nhãn. `Esc` thoát màn con trước, rồi mới đóng popover. Mở ra thì focus vào dòng đầu; đóng thì trả focus về nút mở. Bấm ra ngoài thì đóng. Theo cách `ContextMenu` / `chapter-meta-popover.tsx` đang làm.
- Popover căn phải theo nút và không tràn khỏi màn hình hẹp (`max-width: min(360px, 100vw - 16px)`).

## Tasks

1. Export `LangForm` từ `chapter-meta-popover.tsx` (không đổi hành vi).
2. Viết `RunControl` theo hành vi trên. State `{mode, scope, translate}` giữ trong component, khởi tạo từ `options.defaults`, reset khi `status` đổi, `normalize` sau mỗi lần đổi.
3. Viết CSS theo token sẵn có (màu nhấn, viền, bo góc của `.cw-orig`, `.btn-primary`, menu ngữ cảnh). Dòng có tiêu đề đậm vừa + mô tả `muted small`, giống ảnh Koharu.
4. Thêm key i18n `chapter.runControl.*` cho cả `en.json` và `vi.json` (nếu phase 1 chưa thêm: tiêu đề dòng, tên/mô tả 4 bước và 2 chế độ làm lại, tên phạm vi, nhãn aria).

## Verification

- `pnpm --filter @mtl/web typecheck`
- `pnpm biome check apps/web/src/features/chapter`
- Test i18n hiện có (kiểm key en/vi khớp nhau) trong `pnpm --filter @mtl/web test` phải qua.
