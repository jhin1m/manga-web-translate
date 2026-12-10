---
phase: 1
title: "Phase 1: run-options-model"
status: done
priority: P1
effort: "4h"
dependencies: []
---

# Phase 1: Mô hình lựa chọn chạy (thuần + test) + cờ `manual_cleanup`

<!-- Updated: Validation Session 1 - đổi mô hình Bước sang 4 bước + Chạy tiếp / Làm lại; thêm cờ manual_cleanup -->

## Goal

Viết một hàm thuần. Nó nhận trạng thái chương, danh sách trang, trang đang mở và các trang đang chọn, rồi trả về:
- trạng thái 4 bước trong phạm vi đang chọn;
- các chế độ chạy (Chạy tiếp / Dịch lại / Quét lại từ đầu) với lý do khi bị tắt;
- lệnh API cụ thể và nhãn nút Chạy.

Thêm vào API tiến độ một cờ chỉ-đọc `manual_cleanup` để biết trang nào đã tẩy chữ tay.

## Files

- Modify: `apps/api/src/routes/progress.ts`: thêm `manual_cleanup: p.cleanRev !== p.maskRev`. Đây đúng là điều kiện mà `rescanPages` dùng để trả 409 `page_has_manual_cleanup`. Ghi comment chỉ tới `apps/api/src/jobs/translate-chain.ts` để hai chỗ không lệch nhau.
- Modify: `apps/api/test/translate-chain.test.ts` (hoặc test progress hiện có): kiểm cờ đúng với trang đã / chưa tẩy tay.
- Modify: `apps/web/src/features/chapter/api.ts`: thêm `manual_cleanup: boolean` vào `ProgressPage`.
- Create: `apps/web/src/features/chapter/run-options.ts`
- Create: `apps/web/src/features/chapter/run-options.test.ts`
- Modify: `apps/web/src/features/chapter/primary-action.ts` + `primary-action.test.ts`: bỏ trường `menu` và bỏ nhánh `export`, thêm `exportVisible`.
- Modify: các fixture test web có dựng `ProgressPage` (grep `ocr_ready:` trong `*.test.ts`) để thêm trường mới.

## Trạng thái 4 bước theo trang

Bước 1–3 (Phát hiện chữ, Đọc chữ, Xoá chữ) chạy chung một job `page.prepare`, nên dùng chung một trạng thái. Bước 4 là Dịch. Trang bị bỏ qua (`skipped`) không tính.

| Trạng thái | Bước 1–3 | Bước 4 (Dịch) |
|---|---|---|
| `done` | `ocr_ready` | `status === "ready"` |
| `failed` | `status === "failed" && !ocr_ready` | `status === "failed" && ocr_ready` |
| `running` | `status` là `pending`/`preparing` và có job chạy | `status === "translating"` hoặc `translate_queued` |
| `todo` | các trường hợp còn lại | các trường hợp còn lại |

Chương nháp chưa có trang: cả 4 bước đều `todo`, đếm theo số ảnh nguồn.

Popover hiện số đếm `done/tổng` cho từng dòng (dòng 1–3 cùng số), kèm biểu tượng ✓ / ○ / ✕ / ⟳.

## Chế độ và lệnh

**Chạy tiếp** (mặc định): chỉ chạy bước chưa xong hoặc bị lỗi.

| Tình huống | Phạm vi | Lệnh | Nhãn ví dụ |
|---|---|---|---|
| Chương nháp có ảnh | chỉ `chapter` | `commit` target `translated`; nếu bỏ tick "Dịch" thì target `prepared` | "Dịch chương" / "Chỉ xoá chữ + OCR" |
| Có trang lỗi (`failed > 0`) | chỉ `chapter` | `retryFailed` (ưu tiên trước) | "Chạy lại 3 trang lỗi" |
| Chương `prepared`, không lỗi | `chapter` | `translatePrepared` | "Dịch 20 trang" |
| Có trang `ocr_ready` chưa `ready`, không lỗi, không bận | `chapter`/`page`/`selected` | `retranslate(ids)` (chỉ các trang đó) | "Dịch 2 trang còn thiếu" |
| Mọi bước trong phạm vi đã xong | – | tắt nút, tooltip "Mọi bước đã xong — chọn Làm lại để chạy lại" | – |

Ô tick "Dịch" chỉ bỏ được ở chương nháp. Đó là tính năng "Chỉ xoá chữ + OCR" cũ, giữ lại để soát trước khi dịch. Ở các trạng thái khác, dòng Dịch chỉ để xem.

Trang lỗi ở bước 1–3 khi Phạm vi là `page`/`selected`: không có API chạy riêng từng trang, nên tắt kèm lý do "Chạy lại trang lỗi bước 1–3 bằng phạm vi Cả chương".

**Làm lại bước đã xong:**

| Chế độ | Trang nhận | Lệnh | Ghi chú |
|---|---|---|---|
| Dịch lại | trang `ocr_ready`, không bận | `retranslate(ids)`; phạm vi `chapter` thì gọi không truyền ids | giữ OCR và chỗ sửa tay |
| Quét lại từ đầu | trang `ocr_ready`, không bận, không `manual_cleanup` | `rescanPages(ids)` | được dùng cả phạm vi `chapter`; dòng mô tả ghi "bỏ qua N trang đã tẩy tay"; nếu không còn trang nào thì tắt kèm lý do |

Sau khi chạy thành công, chế độ quay về Chạy tiếp.

## Phạm vi

`chapter` / `page` (trang đang mở) / `selected` (các trang đang chọn). Mặc định là `selected` nếu có trang được chọn, không thì `chapter`.

Lý do tắt:
- `page`: không có trang đang mở, hoặc trang đang mở bị bỏ qua.
- `selected`: chưa chọn trang nào.
- Chương nháp: chỉ có `chapter`.

`normalize(choice, options)` chuyển phạm vi hoặc chế độ không hợp lệ về lựa chọn hợp lệ đầu tiên.

## API dự kiến

```ts
export type StageState = { done: number; failed: number; running: number; total: number };
export type RunMode = "continue" | "retranslate" | "rescan";
export type RunScope = "chapter" | "page" | "selected";
export type RunRequest =
  | { kind: "commit"; target: "translated" | "prepared" }
  | { kind: "translate-prepared" }
  | { kind: "retranslate"; pageIds?: string[] }
  | { kind: "rescan"; pageIds: string[] }
  | { kind: "retry" };
export function stageStates(pages, scopeIds): { prepare: StageState; translate: StageState };
export function runOptions(input): RunOptions | null; // null khi primaryAction lo (upload/cancel/reslice)
export function normalize(choice, options): RunChoice;
export function toRequest(choice, input): RunRequest | { off: string };
export function runLabel(choice, input): string;
```

## Tasks

1. Thêm `manual_cleanup` vào `progress.ts` + test API.
2. Thêm trường vào `ProgressPage` và sửa các fixture test.
3. Viết `run-options.ts` theo các bảng trên. Mọi nhãn và lý do lấy từ `t()` với key `chapter.runControl.*`, thêm vào `en.json` + `vi.json` ngay trong phase này.
4. Viết `run-options.test.ts`, phủ:
   - mỗi hàng của bảng trạng thái và của hai bảng lệnh;
   - thứ tự ưu tiên lỗi trước thiếu dịch;
   - lọc `manual_cleanup`;
   - mọi lý do tắt;
   - `normalize`;
   - nhãn số ít / số nhiều.
5. Sửa `primary-action.ts` (bỏ `menu`, `export` tách ra; `review`/`done`/`partial_failed` có trang thì trả `null`) và test.

## Verification

- `pnpm --filter @mtl/web exec vitest run src/features/chapter/run-options.test.ts src/features/chapter/primary-action.test.ts`
- `pnpm --filter @mtl/api exec vitest run test/translate-chain.test.ts` (cần Postgres dev; nếu không chạy được thì ghi rõ)
- `pnpm --filter @mtl/web typecheck`: lỗi ở chỗ còn dùng `primary.menu` sẽ được sửa ở phase 3.
