---
title: Plan redesign cụm chạy AI kiểu Koharu
date: 2026-11-26
summary: "Lập plan 4 phase thay nút chính + menu ⋯ bằng cụm Model/Chạy có màn 4 bước, Xuất tách riêng"
---

# Plan redesign cụm chạy AI kiểu Koharu

## What happened
- User thấy menu `⋯` và nút chính trên thanh trên màn chương quá cơ bản so với Koharu, và đánh giá UI/UX của Koharu rất tốt.
- Brainstorm chốt hướng A: cụm `[Model ▾][▶ Chạy]` có popover Phạm vi / Bước / Model / Ngôn ngữ. Panel phải kiểu Layers/Story để làm sau.
- Plan: `plans/261126-1629-chapter-run-control-redesign/` (4 phase, ~13h).

## Decision
- Xuất là nút riêng, màu nhấn khi chương xong; nút Chạy thành nút phụ để tránh lỡ tay dịch lại cả chương.
- Màn Bước làm theo Koharu: hiện 4 bước kèm trạng thái theo phạm vi. Chạy chỉ chạy bước chưa xong hoặc bị lỗi; Dịch lại và Quét lại từ đầu là lựa chọn riêng. Bước 1–3 chạy chung job `page.prepare`, nên hiển thị chung một trạng thái.
- "Quét lại từ đầu" bỏ qua trang đã tẩy chữ tay. Để làm được, API tiến độ thêm cờ chỉ-đọc `manual_cleanup` (`cleanRev !== maskRev`, đúng điều kiện 409 của `rescanPages`). Đây là thay đổi backend duy nhất.
- Bài học: câu hỏi về rescan lúc đầu dùng thuật ngữ API nên user không hiểu. User nghĩ theo mô hình bước của Koharu, không theo endpoint.

## Next steps
- `/ak-cook plans/261126-1629-chapter-run-control-redesign/plan.md`.
- Sau đó brainstorm riêng panel phải kiểu Koharu (Layers / Story).

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
