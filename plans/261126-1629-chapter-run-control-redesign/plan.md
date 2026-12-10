---
title: "Redesign cụm chạy AI trên thanh trên màn chương (kiểu Koharu)"
description: "Thay nút chính + menu ⋯ bằng cụm [Model ▾][▶ Chạy] có popover Phạm vi / Bước / Model / Ngôn ngữ, tách Xuất thành nút riêng, chỉ sửa frontend."
status: completed
priority: P1
effort: 13h
branch: main
tags: [feature, frontend]
blockedBy: []
blocks: []
created: 2026-11-26
---

# Redesign cụm chạy AI trên thanh trên màn chương

## Overview

Thay nút chính + menu ⋯ bằng cụm `[🤖 Model ▾][▶ Chạy]` có popover Phạm vi / Bước / Model / Ngôn ngữ. Màn Bước hiện 4 bước như Koharu; Chạy chỉ chạy phần chưa xong, còn Làm lại là lựa chọn riêng. Xuất tách thành nút riêng. Menu `⋯` chỉ còn Hoạt động và Phím tắt. Chia đôi chuyển vào menu `▾` của nút Original. Gần như chỉ sửa frontend: API hiện có (`commit`, `translate-prepared`, `translate` với `page_ids`, `rescan`, `retry-failed`) đã đủ; backend chỉ thêm cờ chỉ-đọc `manual_cleanup` vào API tiến độ.

Nguồn: [biên bản brainstorm](../reports/brainstorm-261126-2321-chapter-run-control-redesign.md).

## Phases

| # | Phase | Status |
|---|-------|--------|
| 1 | [Mô hình lựa chọn chạy (thuần + test)](./phase-01-run-options-model.md) | Completed |
| 2 | [Component cụm Chạy + popover](./phase-02-run-control-popover.md) | Completed |
| 3 | [Gắn vào thanh trên + menu ⋯ + Original ▾](./phase-03-topbar-integration.md) | Completed |
| 4 | [Kiểm tra](./phase-04-verification.md) | Completed |

Phase 2 và 3 cùng phụ thuộc phase 1; phase 3 phụ thuộc phase 2; phase 4 chạy cuối.

## Quyết định thiết kế (tự chốt, lý do ngắn)

1. **Xuất là nút riêng, không nằm trong cụm Chạy.** Koharu cũng để Run và Export riêng. Nếu gộp, chương đã xong sẽ phải chọn giữa "Chạy" và "Xuất" ở cùng một nút. Nút Xuất hiện khi chương có trang và đang ở `review`, `done` hoặc `partial_failed`. Khi `review`/`done`, nút Xuất là nút chính (màu nhấn) và nút Chạy là nút phụ, để tránh lỡ tay dịch lại cả chương tốn AI.
2. **Màn Bước theo kiểu Koharu (user chốt):** hiện 4 bước kèm trạng thái theo phạm vi đang chọn. Nút Chạy chỉ chạy bước chưa xong hoặc bị lỗi ("Chạy tiếp"). Muốn làm lại bước đã xong thì chọn "Dịch lại" hoặc "Quét lại từ đầu". "Quét lại từ đầu" bỏ qua trang đã tẩy chữ tay; để làm được, API tiến độ thêm cờ chỉ-đọc `manual_cleanup`. Đây là ngoại lệ backend duy nhất: không có migration, không đổi job.
3. **Không nhớ lựa chọn giữa các lần mở.** Bước mặc định đi theo trạng thái chương. Phạm vi mặc định là "các trang đang chọn" nếu có trang được chọn, không thì "cả chương". Khi trạng thái chương đổi, lựa chọn trở về mặc định.
4. **Dòng Model chỉ để xem.** Đọc `GET /api/admin/settings` (đã có `adminSettingsKey`) và hiện model của bước dịch (hoặc "Auto (model)"). Nếu bị 403 (bản hosted, không phải admin), chỉ hiện "Auto" và ẩn link Cài đặt.
5. **Dòng Ngôn ngữ dùng lại `LangForm`** của `chapter-meta-popover.tsx`, không viết form mới. Ô ngôn ngữ trên thanh trên vẫn giữ.
6. **Giữ nút "Dịch N trang" ở cột trang.** Nó là lối tắt ngay cạnh chỗ chọn trang, không đổi trong plan này.
7. **Nhãn nút Chạy của chương nháp vẫn là "Translate chapter" / "Dịch chương"**, để e2e `i18n-en-smoke.spec.ts` và thói quen cũ vẫn đúng.

## Non-goals

- Panel phải kiểu Koharu (Layers / Story).
- Tách bước 1–3 thành job riêng, đổi model cho riêng một lượt, thay đổi worker / job chain / migration.
- Thanh chọn `[Gốc | Dịch | Chia đôi]` (đã bỏ trước đây).

## Success Criteria

- [x] Màn Bước hiện đúng trạng thái 4 bước theo phạm vi. Chạy tiếp chỉ chạy phần chưa xong hoặc lỗi. Dịch lại và Quét lại từ đầu chạy đúng; Quét lại bỏ qua trang đã tẩy tay. Tổ hợp không hợp lệ bị tắt và tooltip nói lý do.
- [x] Popover hiện đúng model của bước dịch và ngôn ngữ đích của series; đổi được ngôn ngữ ngay trong popover.
- [x] Menu `⋯` chỉ còn Hoạt động (kèm số việc đang chạy) và Phím tắt; Chia đôi nằm trong `Original ▾`; phím `\` và giữ `O` không đổi.
- [x] Đang chạy thì nút Chạy thành Huỷ; Tải ảnh và Cắt lại trang vẫn như cũ.
- [x] `pnpm --filter web test`, typecheck, biome và e2e `i18n-en-smoke` đều qua; soát bằng mắt ở cả en và vi.

## Validation Log

### Session 1 (26/11/2026)

- Verification: các khẳng định về API (`commit` target, `translate` + `page_ids`, `rescan` 409 khi `cleanRev !== maskRev`), `LangForm`, `adminSettingsKey`, `autoSlotModel` và e2e `i18n-en-smoke` đã kiểm trong code. Failed: 0.
- Hỏi 1: nút Xuất → user chọn **Xuất là nút riêng, màu nhấn** khi chương xong.
- Hỏi 2: quét lại cả chương → user thấy câu hỏi khó hiểu và mô tả cách Koharu làm: mỗi trang có 4 bước, bước xong là xong, bước chưa xong thì chạy tiếp. Sau khi giải thích lại, user chọn **4 bước + Chạy tiếp, Làm lại là lựa chọn riêng**.
- Lan truyền: phase 1 viết lại (mô hình bước, cờ `manual_cleanup`, effort 4h); phase 2 cập nhật màn Bước; phase 4 cập nhật mục soát.
- Sweep: các phase đều dùng cùng tên `RunMode`/`RunScope`/`RunRequest`; không còn chỗ nào nói "tắt quét lại cả chương" hay "chỉ sửa frontend" tuyệt đối.
