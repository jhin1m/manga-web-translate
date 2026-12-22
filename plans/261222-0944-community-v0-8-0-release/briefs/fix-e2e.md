# Brief: fix-e2e (issue #7)

Đọc trước: `briefs/rules.md` cùng thư mục, và `gh issue view 7`.

- Worktree: `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-wt/fix-e2e`, nhánh `fix/desktop-e2e-red`
  (đã tạo từ `main` = `c85661f`).
- Được sửa: `apps/web/e2e/**`; code app (`apps/web/src/**`, `apps/api/src/**`) chỉ khi chứng minh được đó là hồi quy.
  Không đụng `apps/web/src/features/chapter/context-menu.tsx` (pane khác đang sửa).

## Mục tiêu

Bộ e2e desktop và mobile xanh trọn trên nhánh, để phát hành v0.8.0 với bộ test đáng tin.

1. Ba test đỏ sẵn trên `main`:
   - `block-panel.spec.ts:317` nhấp đúp khối khi panel đang thu: `toBeHidden()` nhưng phần tử vẫn hiện.
   - `click-budget.spec.ts:43` thả 5 ảnh rồi một cú bấm Dịch chương: chip mong "Đang cắt trang", nhận "Đang chờ lượt".
   - `full-flow.spec.ts:16` thả dải, dịch, sửa, xuất: dòng 43 chờ `held.length > 0`, nhận 0.
2. `upload-chapter.spec.ts:22` và `:174` hỏng khi chạy chung lượt với spec tạo chương ở series khác (ZIP thả ở home vào
   series của chương mới nhất thay vì "Series e2e"). Cho test tự tạo hoặc tự chọn series riêng.

Với mỗi test: tái hiện, tìm commit làm đổi hành vi (`git log -S`, `git bisect` nếu cần), đối chiếu với hành vi hiện tại
(hàng đợi chia lượt theo chương: N worker → N chương; cụm Chạy mới với popover phạm vi / bước / model / ngôn ngữ; giao
diện tablet / điện thoại). Hành vi mới đúng thì sửa test cho khớp ý định của test; hồi quy thì sửa code, kèm test bắt
được hồi quy.

## Done

- Ba test trên và hai test upload xanh, cả khi chạy riêng lẫn khi chạy trọn bộ.
- Trọn bộ `pnpm --filter @mtl/web exec playwright test` (desktop + mobile) xanh, chạy qua khoá; ghi số pass / fail.
- `pnpm typecheck`, `pnpm lint` sạch; unit test phần code đụng tới (nếu có) xanh.
- PR vào `main` với `Closes #7`, label `in review`. Báo cáo: `reports/fix-e2e-report.md`, ghi nguyên nhân từng test
  (test sai hay code hồi quy, commit gây ra).
