# Sửa lỗi review backend — session `fix-be`, 11/12/2026

Nhánh `fix/review-backend` (tách từ `dfcf20c`). Nguồn: [code-reviewer-261211-backend-review.md](./code-reviewer-261211-backend-review.md).

Cả 3 lỗi phải sửa đã hết, và mỗi lỗi có test đỏ trước khi sửa, xanh sau khi sửa. Hai quyết định của điều phối đã áp dụng; phát hiện #4 chỉ ghi lưu ý trong docs.

## Đã làm và bằng chứng

| Commit | Nội dung |
|---|---|
| `3d21283` | #1, tài khoản bị khoá không tính vào trần, docs đăng ký, lưu ý #4 |
| `3aae055` | #2 |
| `19ffb8e` | #3 |

### #1. GET/HEAD vào đường đăng ký trả 500 khi đặt trần

- Sửa: `apps/api/src/auth.ts` chỉ xếp hàng request `POST` có path kết thúc bằng `/sign-up/email`.
- Test mới trong `apps/api/test/signup.test.ts`: `GET|HEAD on the sign-up path answers the same with and without a cap` (so cả mã lẫn body).
- Trước khi sửa: `expected 500 to be 404`. Sau khi sửa: pass.
- Test `never goes over the cap when many sign-ups arrive at once` vẫn pass, tức POST vẫn đi qua hàng đợi.

### Tài khoản bị khoá không tính vào trần

- Sửa: `isSignupFull` trong `apps/api/src/lib/system-settings.ts` thêm điều kiện `disabled_at is null`.
- Test mới: `does not count disabled accounts: locking one frees its slot` (đầy → khoá 1 tài khoản → `open` → đăng ký được đúng 1 người → lại từ chối).
- Trước khi sửa: các ca trần đỏ (`expected [ 'full', 'full' ] to deeply equal [ 'open', 'open' ]`). Sau khi sửa: `signup.test.ts` 23/23 pass.

### #2. `cost-report` trộn worker Mac với Modal

- Sửa: `apps/api/src/billing/cost-report.ts` join `usage_ledger.job_id → jobs.dispatch_id`. Số trang, giây và tiền GPU mỗi trang chỉ tính trên phần Modal (cộng GPU rỗi); phần Mac in dòng riêng.
- Test: `apps/api/test/cost-report.test.ts` có job Modal, job Mac (giây GPU đơn giá 0) và dòng của job đã xoá. Ca `Mac pages do not dilute the GPU cost per page` dùng đúng kịch bản review (150 trang Mac, 50 trang Modal) và ra `$0.0666 / 50`.
- Trước khi sửa: 7/11 đỏ. Sau khi sửa: 11/11 pass.
- Chạy thật `pnpm cost-report --days 30` trên DB test: in đủ các dòng, không lỗi SQL.
- Cách đo mới đã ghi ở `docs/benchmarks/phase-07-prod.md`, mục "Đo chi phí".

### #3. `/drain` trả 500 với chữ ký ngoài ASCII

- Sửa: `worker/mtl_worker/dispatch_auth.py` so sánh chữ ký dạng bytes.
- Test: thêm 2 ca vào `test_bad_missing_or_stale_signature_is_401_without_spawn`.
- Trước khi sửa: `TypeError: comparing strings with non-ASCII characters is not supported`. Sau khi sửa: 401, không spawn.

### Docs

`docs/deployment-guide.md`: bỏ câu "giữ `false` tới Phase 8" ở bảng env và ở checklist nâng cấp; ghi rằng mở đăng ký được khi đã đặt `SIGNUP_MAX_USERS` + 2 hạn mức, chưa xác thực email. Dòng `SIGNUP_MAX_USERS` ghi tài khoản bị khoá không tính và một câu lưu ý về dò email ở mép trần (#4).

## Gate

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @mtl/api typecheck` | pass |
| `pnpm --filter @mtl/api exec vitest run test/signup test/cost-report test/admin` | 8 file, 104/104 pass |
| `pnpm exec biome check apps/api/src apps/api/test scripts/cost-report.ts` | 185 file, không lỗi |
| `uv run pytest -q tests/test_drain_web.py tests/test_worker_drain.py` | 17/17 pass |
| `uv run ruff check mtl_worker/dispatch_auth.py tests/test_drain_web.py` | pass |
| `uv run mypy mtl_worker/dispatch_auth.py tests/test_drain_web.py` | pass |

Lệnh nặng chạy qua khoá chung. Không chạy e2e và toàn bộ test API vì thay đổi không chạm giao diện hay hàng đợi.

## Quyết định đã tự chốt

- So khớp path đăng ký bỏ qua dấu `/` cuối, để không có biến thể URL nào lọt khỏi hàng đợi.
- Sửa #3 trong `verify` thay vì `drain_web`, vì đó là nơi gây lỗi và mọi người gọi đều được bảo vệ.
- Dòng ledger của job đã xoá (`job_id` null) không gán cho Mac hay Modal mà in dòng "Không rõ nơi chạy", vì gán theo `dispatch_id` null sẽ đẩy nhầm chi phí Modal sang Mac.
- LLM mỗi trang vẫn chia cho mọi trang (tiền LLM không phụ thuộc nơi chạy); dòng "Tổng" in giá một trang Modal = LLM/trang + GPU/trang.
- Docs ghi thêm rằng mở khoá lại một tài khoản có thể làm số tài khoản vượt trần; không chặn thao tác mở khoá.

## Giới hạn còn lại của cách đo

- `jobs.dispatch_id` là của lần claim gần nhất, nên job chạy lại ở nơi khác được tính trọn cho nơi sau.
- Xoá chương của lô đo làm trang Modal biến khỏi mẫu số trong khi GPU rỗi vẫn tính đủ, nên GPU/trang bị cao lên.
- Worker dùng token Modal nhưng claim không kèm `dispatch_id` được tính là Mac (theo quy ước đã chốt); tiền của nó vẫn hiện ở dòng Mac.

Cả ba đã ghi hoặc suy ra được từ `phase-07-prod.md`; khi đo lô 200 trang nên tắt worker Mac và chưa xoá chương.

## Phát hiện ngoài phạm vi

- `.env.example`: chú thích vẫn ghi "Production: giữ false tới khi có xác thực email + hạn mức dung lượng", và chú thích `SIGNUP_MAX_USERS` chưa nói tài khoản bị khoá không tính. Nên sửa cho khớp docs.
- Runbook beta ở repo private: nếu có ghi "tài khoản bị khoá vẫn tính vào trần" hoặc hướng dẫn xoá user bằng SQL để nhả suất thì cần cập nhật (tôi không mở repo đó).

## Dọn dẹp

Đã xoá DB test `mtl_test_api_946ed94d`, `worker/.venv` và cache pytest/mypy/ruff. Còn các thư mục `__pycache__` trong `worker/` (đã gitignore) vì hook chặn lệnh đụng tới chúng. Không bật server hay tunnel nào.

## Câu hỏi còn mở

Không có.
