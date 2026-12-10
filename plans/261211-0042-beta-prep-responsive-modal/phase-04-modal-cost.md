# Phase 4 — Chạy thật đường GPU Modal + `pnpm cost-report`

## Mục tiêu

Chứng minh đường worker GPU Modal (scale-to-zero, chỉ bật khi có job) chạy thật end-to-end trước khi beta, và có lệnh
đo giá vốn mỗi trang. Chưa có VPS: API chạy trên máy dev, mở ra ngoài bằng tunnel tạm.

## Bối cảnh

- `worker/modal_app.py` (docstring đầu file là các bước setup), dispatcher `apps/api/src/jobs/dispatcher.ts`, reaper,
  ledger `apps/api/src/billing/ledger.ts` + bảng `usage_ledger` (cột `kind`, `cost_usd`), giá `billing/prices.ts`,
  `docs/deployment-guide.md` mục Modal, `docs/benchmarks/phase-07-prod.md` (bảng chỉ tiêu "chưa đo").
- Modal CLI: `uvx modal ...`, đã đăng nhập (profile `jhin1m`, gói Starter có $30/tháng). Tunnel:
  `cloudflared tunnel --url http://localhost:<port>` (quick tunnel, không cần tài khoản).
- Key AI: `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` có trong `.env` gốc repo. Provider chính là Anthropic.

## Việc cần làm

1. Chạy API dev (Postgres dev `mtl-dev-postgres-1` đã lên) với `DISPATCHER_ENABLED=true`, `MODAL_DRAIN_URL`,
   `MODAL_DRAIN_SECRET` và URL công khai là URL tunnel, sao cho link ảnh `/files/...` mà worker nhận được là link qua
   tunnel. Không sửa `.env` gốc: dùng biến môi trường của tiến trình hoặc file env tạm ngoài repo.
2. Tạo token worker `--kind modal`, volume `mtl-models` (đẩy model đã kiểm sha256), secret `mtl-worker`, rồi
   `modal deploy`. Dùng GPU mặc định L4.
3. Tạo một tài khoản test, upload 1 chương mẫu ≥ 5 trang (lấy ảnh trong `apps/web/e2e/fixtures` hoặc fixture worker;
   nếu không có ảnh manga thật phù hợp thì dùng ảnh có chữ sẵn trong repo và ghi rõ trong báo cáo), chạy dịch tới xong.
4. Xác nhận: container Modal bật khi có job và tự tắt sau khi rảnh (xem `uvx modal app logs` / `modal container list`);
   `usage_ledger` có dòng GPU (`gpu_seconds`, `gpu_idle_seconds`) và dòng LLM của chương đó.
5. Hỏng ở đâu thì tìm nguyên nhân gốc và sửa code ở repo này (worker, dispatcher, cấu hình image…), kèm test khi hợp lý.
6. Thêm lệnh `pnpm cost-report` (script ở `scripts/`, đăng ký trong `package.json` gốc): in theo khoảng ngày (mặc định
   7 ngày) số trang đã xử lý, tổng và trung bình chi phí mỗi trang tách LLM / GPU, tuỳ chọn lọc theo user. Đọc DB qua
   code DB sẵn có (xem `scripts/budget-resume.ts`, `scripts/create-user.ts`). Có unit/integration test cho phần tính.
7. Ghi số đo thật (cold start tới trang đầu, thời gian/trang khi ấm, chi phí GPU và LLM mỗi trang, GPU dùng) vào
   `docs/benchmarks/` (cập nhật `phase-07-prod.md` hoặc file mới), và sửa `docs/deployment-guide.md` mục Modal nếu
   bước thật khác tài liệu.
8. Dọn dẹp: tắt tunnel, tắt API dev đã bật, `modal app stop` app test nếu không còn cần (giữ volume + secret, ghi
   tên vào báo cáo), thu hồi token worker test.

## Giới hạn chi phí

Tổng tiền AI + GPU của phase này không quá khoảng $5 và phải nằm trong phần Modal tặng. Đặt
`MODAL_MAX_CONTAINERS=1`. Sắp vượt thì dừng và báo điều phối.

## File được sửa

`worker/**`, `apps/api/src/jobs/**`, `apps/api/src/billing/**`, `apps/api/src/env.ts` (chỉ khi thật cần cho Modal),
test API tương ứng, `scripts/cost-report.ts` (mới), `package.json` gốc (chỉ thêm script), `docs/benchmarks/**`,
`docs/deployment-guide.md` (mục Modal).

## Không được sửa

`apps/web/**`, `apps/api/src/auth.ts`, `apps/api/src/lib/health.ts`, `.env` gốc repo.

## Kiểm tra (Done)

1. Bằng chứng chương ≥ 5 trang dịch xong qua Modal: id chương, trạng thái, truy vấn ledger kèm kết quả.
2. Bằng chứng container tự tắt (log hoặc danh sách container trống sau thời gian rảnh).
3. `pnpm cost-report` chạy ra số thật; test của nó xanh.
4. Typecheck API, test API liên quan, `pnpm biome check`, test worker (`uv run pytest` nếu đụng worker) xanh.
5. Không còn tunnel, API dev hay container Modal nào do phase này bật.
