# Báo cáo fix-e2e (issue #7)

Trọn bộ e2e xanh: 152 pass, 0 fail (desktop 127, mobile 25). PR: https://github.com/jhin1m/manga-web-translate/pull/15, nhánh `fix/desktop-e2e-red`, chưa merge.

## Nguyên nhân và cách sửa

| Test | Loại | Nguyên nhân | Commit gây ra |
|---|---|---|---|
| `block-panel.spec.ts:317` | Lỗi code | Lần bấm thứ hai của nhấp đúp gọi `select` lại khối đã chọn, nên panel mở ngay trước khi ô sửa chữ kịp huỷ. | Lỗi có trong code `0bf84d5` (06/11). Assertion do `b5ae1cd` thêm cùng ngày và đỏ từ đầu. |
| `click-budget.spec.ts:43` | Test cũ | Không có worker chạy nên chip đúng là "Đang chờ lượt". | `e87c652` và `28a3ee2` (19/11) |
| `full-flow.spec.ts` (nay ở dòng 15) | Test cũ | Ảnh tải lên `/files/…` cùng origin nên bộ lọc theo origin khác không bắt được. Sau đó còn gặp cùng thay đổi chip như trên. | Đợt bỏ MinIO 25/11 (merge `dfd6a08`) |
| `upload-chapter.spec.ts:22` | Test phụ thuộc thứ tự | Tên ZIP không khớp series nào nên home chọn series của chương mới nhất. Đây là hành vi chủ đích của app. | Không phải hồi quy |
| `upload-chapter.spec.ts:174` (nay ở dòng 183) | Test phụ thuộc thứ tự | Test cần chương 501 do test trước tạo trong "Series e2e". | Không phải hồi quy |

- Code: `apps/web/src/features/editor/canvas/TextLayer.tsx` chỉ chọn khối khi khối chưa được chọn. Test `block-panel` giữ nguyên và là test bắt lỗi này.
- Test: hai test chip kiểm thêm trạng thái server là `ingesting`. Hai test upload tự tạo series riêng.

## Bằng chứng

- Trước khi sửa, ba test đầu đỏ với đúng lỗi ghi trong issue. Hai test upload không được tái hiện ở trạng thái đỏ; nguyên nhân lấy từ việc đọc `drop-to-translate.ts` và nội dung test.
- `block-panel` cũng đỏ ở `dfd6a08`, `11d7c99`, `1d174db`, `b5ae1cd` và ở code `0bf84d5` chạy với spec của `b5ae1cd`. Vì vậy cụm Chạy mới và giao diện tablet không gây ra lỗi. Chưa thử commit cũ hơn `0bf84d5`.
- Commit gây ra của `click-budget` và `full-flow` xác định qua lịch sử git và đọc code, không chạy bisect.
- Năm test xanh khi chạy riêng và khi chạy trọn bộ: `pnpm --filter @mtl/web exec playwright test`, 9,1 phút.
- `pnpm --filter @mtl/web test`: 658 pass. `pnpm typecheck` và `pnpm lint` sạch.

## Ghi chú

- Đã cài Chromium headless của Playwright vào cache máy vì bản khớp chưa có.
- Đã bật Postgres dev (`mtl-dev-postgres-1`) và để chạy cho các pane khác. Worktree, MinIO và Caddy tạm dùng để dò commit đã xoá.

Không còn việc tồn đọng, ngoài review và merge PR.
