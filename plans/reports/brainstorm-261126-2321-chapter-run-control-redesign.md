# Brainstorm: redesign cụm chạy AI trên thanh trên màn chương (kiểu Koharu)

Ngày: 26/11/2026 · Trạng thái: đã chốt hướng A, chờ lập plan

## Bối cảnh

- `apps/web/src/features/chapter/more-menu.tsx`: nút "Original" + menu `⋯` phẳng gộp 4 loại việc (Chia đôi, lệnh chạy AI theo trạng thái, Hoạt động, Phím tắt), không mô tả, không chọn phạm vi.
- `apps/web/src/features/chapter/primary-action.ts`: nút chính theo trạng thái chương (Tải ảnh → Dịch chương → Huỷ → Xuất) + `menu` phụ đổ vào `⋯`.
- API đã có (`apps/api/src/routes/chapters.ts`):
  - `POST /chapters/:id/commit` với `target: prepared | translated` (chương nháp).
  - `POST /chapters/:id/translate` với `page_ids` tuỳ chọn: dịch lại cả chương hoặc tập trang, giữ OCR và sửa tay.
  - `POST /chapters/:id/rescan` với `page_ids` bắt buộc: xoá chữ + OCR lại + dịch. Trả 409 khi trang đã tẩy chữ tay, trang chưa OCR, trang bị bỏ qua, hoặc có lượt khác đang chạy.
  - `POST /chapters/:id/retry-failed`, `POST /chapters/:id/translate-prepared`.
- Model AI là cài đặt hệ thống theo từng bước (Auto = model phù hợp đầu tiên), sửa ở `/settings` (`features/pipeline/pipeline-settings.tsx`).
- Chọn nhiều trang đã có: `features/chapter/page-selection.ts`.
- Tham chiếu: Koharu (user đánh giá UI/UX rất tốt): `[🤖 Model ▾][▶ Run]`, popover Model / Scope / Stages / Output, menu con có tiêu đề + dòng mô tả.

## Hợp đồng

**Kết quả:** thanh trên có cụm `[Model ▾][▶ <lệnh chính>]`. Popover gồm Phạm vi, Bước (mỗi lựa chọn có mô tả), Model (chỉ xem, có link Cài đặt) và Ngôn ngữ đích (bấm mở popover ngôn ngữ series có sẵn). Menu `⋯` chỉ còn Hoạt động và Phím tắt. Chia đôi chuyển thành menu nhỏ gắn vào nút Original (`[👁 Original ▾]`).

**Ràng buộc:**
- Chỉ sửa frontend; không đổi API, job chain hay worker.
- Nút chính vẫn đổi theo trạng thái chương; khi đang chạy vẫn là Huỷ, khi xong vẫn là Xuất (menu xuất như cũ).
- Không quay lại thanh chọn `[Gốc | Dịch | Chia đôi]`.
- Lệnh "Quét lại trang" phải có ở popover, không chỉ ở menu chuột phải.
- Giao diện có đủ chuỗi en + vi (theo i18n hiện có); phím `\` và giữ `O` giữ nguyên.

**Không làm:**
- Panel phải kiểu Koharu (Layers / Story): brainstorm riêng sau.
- Bật/tắt từng bước độc lập, hay đổi model cho riêng một lượt (hướng C).
- Đổi cài đặt pipeline.

**Tiêu chí xong:**
1. Từ popover chạy được các tổ hợp hợp lệ:
   - Phạm vi: cả chương, trang đang mở, các trang đang chọn.
   - Bước: "Quét lại + dịch" (rescan), "Chỉ dịch lại" (translate), "Chỉ xoá chữ + OCR" (commit `prepared`, chỉ cho chương nháp), "Chạy lại trang lỗi" (khi có trang lỗi).
2. Tổ hợp không hợp lệ bị tắt, và tooltip nói lý do (VD trang đã tẩy chữ tay thì không quét lại được; chương nháp chỉ có phạm vi cả chương).
3. Popover hiện model đang dùng cho bước dịch (Auto + tên model thực) và ngôn ngữ đích series.
4. Menu `⋯` chỉ còn Hoạt động (kèm số việc đang chạy) và Phím tắt.
5. `primary-action.test.ts` và test mới cho mô hình tổ hợp Phạm vi × Bước đều qua; chạy typecheck và biome; soát bằng mắt trên app cả en lẫn vi.

## So sánh hướng

- **A. Cụm Chạy + popover, chỉ sửa frontend (đã chọn).** Phụ thuộc vào việc API hiện có đủ cho các tổ hợp chọn sẵn. Hỏng trước khi cần bật/tắt từng bước riêng.
- **B. Chỉ dựng lại menu `⋯`.** Phụ thuộc vào giả định vấn đề chỉ là trình bày. Hỏng trước vì vẫn không chọn được phạm vi, vẫn "cơ bản".
- **C. Giống hẳn Koharu.** Phụ thuộc vào việc đáng sửa backend. Hỏng trước vì đụng pipeline đang ổn định, trái ưu tiên "ổn định > nhiều tính năng".

Hướng tốt hơn: không có. Hướng đề xuất trùng với yêu cầu, vì API hiện có đã đủ cho các tổ hợp dạng chọn sẵn.

## Rủi ro cần xử lý trong plan

- Khi quét lại cả chương, API trả 409 nếu có trang đã tẩy chữ tay. Cần chọn một trong hai: lọc bỏ các trang đó kèm thông báo, hoặc tắt lựa chọn đó.
- Nút chính phải gắn với lựa chọn trong popover mà không làm rối luồng chương nháp hiện tại (Tải ảnh → Dịch chương). Đề xuất: nhãn nút chính = Bước đang chọn; trạng thái nháp, đang chạy hoặc xong vẫn theo `primaryAction`.
- Lựa chọn Phạm vi/Bước có nên nhớ giữa các lần mở không: đề xuất không nhớ, mặc định theo trạng thái chương.
- Popover cần đọc model Auto thực tế: kiểm xem web đã có endpoint đọc cài đặt pipeline cho người không phải admin chưa.

## Câu hỏi còn mở

Không còn câu hỏi chặn việc; các rủi ro trên sẽ chốt trong plan.
