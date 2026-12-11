# Review backend PR #8 (integrate/beta-prep) — 11/12/2026

## Phạm vi

- Diff: `git diff main..integrate/beta-prep -- apps/api scripts worker infra .env.example package.json docs/deployment-guide.md docs/benchmarks`
  (17 file, +794 / −46).
- Ba phần: trần đăng ký `SIGNUP_MAX_USERS`, endpoint Modal `/drain` dạng ASGI thuần, `pnpm cost-report`.
- Đã chạy:
  - vitest `signup`, `cost-report`, `admin-limits`: 32/32 pass, chạy trên DB riêng `mtl_rvtest_api_*` (đã xoá sau khi chạy).
  - `tsc -p apps/api`: pass. biome trên 8 file đổi: 0 lỗi.
  - pytest `test_drain_web` + `test_worker_drain`: 17/17 pass. ruff và mypy `drain_web.py`: pass.
- Probe ngoài repo (vitest trong scratchpad, gọi thẳng code của nhánh):
  - GET vào đường đăng ký;
  - đăng ký đồng thời khi không có hàng đợi;
  - đọc trạng thái đăng ký ở mép trần;
  - header chữ ký `/drain` có byte ngoài ASCII.

## Đánh giá chung

Không có lỗi blocking. Trần đăng ký đúng hợp đồng khi chạy 1 process:
- Probe cho thấy hàng đợi thật sự giữ được trần. Gọi `auth.api.signUpEmail` song song (đi vòng qua hàng đợi), 8 request với trần = hiện có + 2 → tạo đủ 8 tài khoản. Qua handler có hàng đợi → đúng 2, như test `never goes over the cap`. Test đó vì vậy có giá trị thật.
- Biến không đặt thì không xếp hàng, không truy vấn DB, `/healthz.signup` giữ nguyên giá trị như trước.

Có 4 phát hiện non-blocking, đều đã kiểm chứng.

## Phát hiện

### 1. [Non-blocking, trung bình-thấp] GET/HEAD `/api/auth/sign-up/email` trả 500 khi đặt `SIGNUP_MAX_USERS`

- **Vị trí:** `apps/api/src/auth.ts:21` và `apps/api/src/auth.ts:131-134`.
- **Mô tả:** Wrapper đưa mọi request có path chứa `/sign-up/email` vào `oneSignUpAtATime`, bất kể method. Hono mount `GET` và `POST` cho `/api/auth/*`, còn HEAD được Hono chuyển sang handler GET. Hàm này dựng lại `new Request(url, { method, headers, body: await req.arrayBuffer() })`. Với GET/HEAD, undici ném `TypeError: Request with GET/HEAD method cannot have body.`, kể cả khi body rỗng.
- **Kịch bản (probe):**
  - Không đặt trần: `GET /api/auth/sign-up/email` → 404, như cũ.
  - `SIGNUP_MAX_USERS=1000`: cùng request → 500 `{"error":"internal"}`, và `app.onError` in stack TypeError ra journald.
  - Bất kỳ bot hay scanner nào gõ URL này cũng sinh 500 kèm một stack trace trong log. Không lộ ra ngoài (body chỉ có `internal`), nhưng là đổi hành vi so với 404 và làm bẩn log/cảnh báo.
- **Đề xuất:** chỉ xếp hàng khi `req.method === "POST"`, và so khớp đuôi path cho chặt (`pathname.endsWith("/sign-up/email")`). Thêm 1 test: đặt trần, `call("/api/auth/sign-up/email")` (GET) → 404.

### 2. [Non-blocking, trung bình] `cost-report` trộn worker Mac (đơn giá GPU 0) với Modal → giá GPU mỗi trang bị loãng, số giây "bận" không khớp số tiền

- **Vị trí:**
  - `apps/api/src/billing/cost-report.ts:76`, `:81`, `:107`, `:115`, `:130`;
  - nguồn gốc ở `apps/api/src/billing/prices.ts:64` (`GPU_USD_PER_S = { mac: 0, modal: 0.000222 }`) và `worker/mtl_worker/runner.py:145-150` (worker Mac cũng báo `gpu_s`).
- **Mô tả:**
  - `pages` đếm mọi lần `page.prepare` xong, gồm cả trang worker Mac làm.
  - `gpuSeconds` cộng `quantity` của mọi dòng `gpu_seconds`, gồm cả giây của Mac (giá 0).
  - `gpuUsd` thì chỉ có tiền Modal.
- **Kịch bản:** trong khoảng đo, Mac làm 150 trang (900 s, $0), Modal làm 50 trang (300 s = $0.0666, cộng GPU rỗi).
  - Báo cáo in `GPU: … (bận 1200.0s $0.0666 …)`: 1200 s × $0.000222 ≠ $0.0666, nên số giây và số tiền tự mâu thuẫn.
  - `GPU/trang` chia cho 200 thay vì 50, nên giá vốn Modal mỗi trang bị thấp đi khoảng 4 lần.
  - Dispatcher ưu tiên Mac (`MAC_GRACE_S`), nên khi chạy lẫn thì phần lớn trang đi qua Mac. Dòng chỉ tiêu "Chi phí GPU lô 200 trang ≤ $1/1000 trang" trong `docs/benchmarks/phase-07-prod.md` (đo bằng `pnpm cost-report`) có thể "đạt" sai nếu worker Mac còn nối vào khi đo.
- **Đề xuất:**
  - Tách theo nơi chạy: join `usage_ledger.job_id → jobs.dispatch_id` (`dispatch_id` null = Mac). Đếm riêng trang Modal / trang Mac và chỉ cộng giây GPU có `unit_cost_usd > 0` vào dòng "bận".
  - Tối thiểu: in cảnh báo khi trong khoảng có dòng `gpu_seconds` với `unit_cost_usd = 0`, và ghi vào `phase-07-prod.md` là phải tắt worker Mac khi đo lô 200 trang.
  - Thêm 1 dòng `gpu_seconds` đơn giá 0 vào `cost-report.test.ts`.

### 3. [Non-blocking, thấp] `/drain`: header chữ ký có byte ngoài ASCII → 500 thay vì 401

- **Vị trí:** `worker/mtl_worker/drain_web.py:63-70`, gọi tới `worker/mtl_worker/dispatch_auth.py:29`.
- **Mô tả:**
  - Header được decode `latin-1`, rồi `hmac.compare_digest(str, str)` ném `TypeError` khi chuỗi có ký tự ngoài ASCII.
  - `TypeError` không phải `DrainAuthError` nên exception thoát khỏi app ASGI, và Modal trả 500.
- **Kịch bản (probe):**
  - `x-mtl-signature: sha256=\xe9` → `TypeError: comparing strings with non-ASCII characters is not supported`.
  - Header ASCII sai → 401, đúng.
  - Không spawn container, không vượt được xác thực. Chỉ vi phạm hợp đồng "sai/thiếu → 401" mà docstring và test ghi, và sinh log lỗi trên Modal.
  - Lỗi này đã có từ bản FastAPI (Starlette cũng decode latin-1), nhưng module mới tuyên bố 401.
- **Đề xuất:** trong `drain_web`, decode header bằng `ascii` và coi `UnicodeDecodeError` là thiếu chữ ký (`None`). Hoặc trong `verify`, so bytes: `hmac.compare_digest(sign(body, secret).encode(), signature.encode("latin-1"))`. Thêm ca này vào `test_bad_missing_or_stale_signature_is_401_without_spawn`.

### 4. [Non-blocking, thấp — đề xuất chấp nhận cho beta] Kênh phụ dò email đã đăng ký ở mép trần qua `/api/auth/signup-status` và `/healthz`

- **Vị trí:** `apps/api/src/auth.ts:83-85`, `apps/api/src/auth.ts:93-96`, `apps/api/src/lib/system-settings.ts:98-115`.
- **Mô tả:**
  - Phản hồi đăng ký đúng hợp đồng: không lộ gì, vì email trùng vẫn nhận 200 giả và khi đầy thì mọi email cùng nhận `SIGNUP_LIMIT_REACHED`.
  - Nhưng số tài khoản chỉ tăng khi email là email mới, và trạng thái `open`/`full` thì công khai.
- **Kịch bản (probe):**
  - Khi số tài khoản = trần − 1: đăng ký bằng email đã có → 200, trạng thái vẫn `open`. Đăng ký bằng email mới → 200, trạng thái chuyển `full`.
  - Kẻ tấn công tự đăng ký rác để đẩy số tài khoản lên trần − 1 (5 lần/giờ/IP). Sau đó thử bao nhiêu email cũng được: mỗi email đã có giữ nguyên `open`, cho tới email chưa có đầu tiên thì khoá suất cuối.
  - Giá trị thấp: chỉ dò được tài khoản beta, và phải chiếm suất trước. Việc chiếm suất mới là rủi ro lớn hơn (xem câu hỏi 1).
- **Đề xuất:** chấp nhận cho beta và ghi vào runbook. Nếu muốn giảm: cache trạng thái `full` ở `signup-status`/`healthz` theo nhịp (ví dụ 60 s), để không đọc được tức thời sau từng lần thử.

## Đã kiểm, không phải lỗi

- **Không đặt biến:** không có hàng đợi, không có truy vấn DB. vitest ghim `SIGNUP_MAX_USERS: ""`. `parseEnv` từ chối `0`, `-1`, `1.5`, `abc`.
- **Không có đường đi vòng qua hàng đợi:**
  - Router của better-call 1.4.2 trả 404 cho `//`, cho dấu `/` cuối không khớp, và không decode `%2F`. Vì vậy mọi request tới được endpoint `/sign-up/email` đều chứa chuỗi `/sign-up/email` và đã vào hàng đợi.
  - Không có chỗ nào trong code gọi `auth.api.signUpEmail` phía server. `createUser` dùng `internalAdapter`; đó là đường admin được phép vượt trần theo hợp đồng.
- **Một process:** `deploy.sh` dùng `systemctl restart` (dừng rồi chạy, không chồng 2 process). API do systemd chạy, đọc `.env` trên máy chủ nên biến mới tới được process.
- **Loại admin khỏi bộ đếm:** `lower(trim(email))` khớp với `normalizeEmail`. Test admin push vào `ADMIN_EMAILS` được `isolate-queue.ts` khôi phục sau mỗi ca, nên không rò sang ca khác.
- **Thứ tự kiểm:** `closed` được xét trước `full` (không lộ "đủ suất" khi đăng ký đang tắt). smoke.sh xử lý đủ 3 nhánh.
- **`/drain`:** handshake lifespan, các mã 404/405/413, giới hạn body 4 KB, `drain.spawn.aio` được await. Việc bỏ `fastapi` khỏi image dựa trên lượt chạy CPU thật mà `phase-07-prod.md` ghi lại; tôi không tự kiểm được trên Modal.
- **`cost-report`:** khoảng nửa mở theo UTC, kiểm ngày không tồn tại, `--to` gồm trọn ngày. Báo cáo theo user thì loại GPU rỗi, không lọc thì cộng GPU rỗi. Mã thoát 2 cho lỗi tham số. Đi qua index `usage_ledger_created_idx` và `usage_ledger_user_created_idx`.

## Thiếu test cho nhánh quan trọng

- GET/HEAD vào đường đăng ký khi đặt trần (phát hiện 1).
- Dòng `gpu_seconds` đơn giá 0 của worker Mac trong `cost-report` (phát hiện 2).
- Header chữ ký `/drain` có byte ngoài ASCII (phát hiện 3).

## Câu hỏi còn mở

1. **Chiếm suất:** chưa có xác thực email; giới hạn 5 lần/giờ/IP. Admin chỉ khoá được tài khoản, mà tài khoản bị khoá vẫn tính vào trần, và không có route xoá user. Muốn nhả suất phải xoá bằng SQL, hoặc nâng `SIGNUP_MAX_USERS` rồi restart. Có muốn tài khoản bị khoá không tính vào trần không? Đây là quyết định sản phẩm.
2. `docs/deployment-guide.md` (dòng `SIGNUP_ENABLED`) vẫn ghi "Production giữ `false` tới Phase 8", ngay cạnh dòng `SIGNUP_MAX_USERS` mới thêm. Câu này mâu thuẫn với kế hoạch mở beta có trần. Cần sửa câu chữ, hoặc trỏ sang runbook beta.

## Ghi chú môi trường

- Lệnh `uv run` của tôi đã tạo `worker/.venv` trong worktree integration. Thư mục này nằm trong `.gitignore`, không ảnh hưởng git.
- DB probe `mtl_rvtest_api_e68c0f8a` đã xoá. Không đụng DB `mtl` hay các cổng 8787/8788/5180.

Status: DONE_WITH_CONCERNS
Summary: Không có lỗi blocking; trần đăng ký, `/drain` và `cost-report` đúng hợp đồng chính, các test liên quan pass. Có 4 phát hiện non-blocking đã kiểm chứng: GET/HEAD vào đường đăng ký trả 500 khi đặt trần; cost-report bị loãng khi có worker Mac; `/drain` trả 500 với chữ ký ngoài ASCII; kênh phụ dò email ở mép trần.
Concerns/Blockers: Nên sửa #1 và #2 trước khi đo chi phí hoặc mở beta. Hai câu hỏi sản phẩm còn mở: tài khoản bị khoá có tính vào trần không, và câu "giữ false tới Phase 8" trong deployment guide.
