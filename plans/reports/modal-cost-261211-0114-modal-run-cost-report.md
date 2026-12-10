# Báo cáo session modal-cost — chạy thật đường Modal + `pnpm cost-report` (11/12/2026)

## Kết quả

Phần GPU **bị chặn**: workspace Modal chưa có phương thức thanh toán, `modal deploy` từ chối mọi function GPU
(`Please add a payment method to use L4 GPU functions`; thử T4 cũng bị từ chối). Thêm thẻ là thao tác tài khoản của
người dùng nên tôi không làm được.

Phần còn lại đã xong, và lần chạy thật đã tìm ra một lỗi chặn đường Modal:

- **Lỗi đã sửa:** endpoint `/drain` trả **422 cho mọi lần dispatcher gọi**, nên Modal không bao giờ chạy job. Nguyên
  nhân gốc: `modal_app.py` có `from __future__ import annotations`, còn handler FastAPI được khai báo trong hàm và
  `Request` được import cục bộ. FastAPI không phân giải được chú thích `req: Request` nên coi `req` là query param bắt
  buộc. Bài kiểm local hồi 20/10 dùng "Modal giả" nên không bắt được lỗi này. Bản sửa thay app FastAPI bằng một app ASGI
  thuần (`worker/mtl_worker/drain_web.py`) có test, image cũng bỏ được `fastapi`.
- Đường Modal chạy thật end-to-end trên **CPU**: dùng bản sao tạm của `modal_app.py` ngoài repo, chỉ đổi GPU→CPU.
  Luồng đi qua tunnel `cloudflared`, dispatcher thật, HMAC, volume, secret và token `kind=modal`; chương 6 trang dịch
  xong, container tự tắt, ledger có dòng GPU + LLM.
- `pnpm cost-report` đã có, chạy ra số thật, có test.
- Đã ghi số đo vào `docs/benchmarks/phase-07-prod.md` và sửa mục 5 của `docs/deployment-guide.md`.

Commit trên `feat/modal-cost-report`: `8e9b508` (fix worker), `7098c59` (cost-report), `37e86ca` (docs).

## Bằng chứng theo mục "Kiểm tra (Done)"

### 1. Chương ≥ 5 trang dịch xong qua Modal — đạt trên CPU, GPU chưa chạy được

- Chương `01a26121-c9e9-7165-8195-947db5567173` (số 2, 6 trang) ở trạng thái `review`, cả 6 trang `ready`. Truy vấn
  `select c.status, count(p.*), string_agg(distinct p.status, ',') from chapters c join pages p …` cho kết quả
  `review | 6 | ready`. Bản dịch đúng nghĩa, ví dụ 「おはよう！」→ "Chào buổi sáng!" và 「先生が来たぞ！」→ "Giáo viên đến kìa!".
- Ledger của chương, truy vấn `usage_ledger join jobs where chapter_id = …` gom theo `type, kind`:

  | job | kind | dòng | số lượng | USD |
  |---|---|---|---|---|
  | chapter.ingest | gpu_seconds | 1 | 5.438 | 0.001207 |
  | chapter.translate | gpu_seconds | 3 | 11.323 | 0.002514 |
  | chapter.translate | llm_tokens_in | 3 | 4950 | 0.001485 |
  | chapter.translate | llm_tokens_out | 3 | 1200 | 0.003000 |
  | page.prepare | gpu_seconds | 6 | 35.851 | 0.007959 |
  | page.prepare | pages | 6 | 6 | 0 |

  GPU rỗi theo dispatch (`user_id` null): dispatch `01a26121-ce72-…` ghi `gpu_idle_seconds` 90.346 ($0.020057),
  dispatch `01a2611e-f1dc-…` ghi 88.285 ($0.019599).
- Log Modal (`uvx modal app logs mtl-worker --tail 400`): trước khi sửa là `POST /drain -> 422 Unprocessable Entity`
  (2 lần), sau khi sửa là `POST /drain -> 401` (không ký), `GET -> 405`, rồi `POST /drain -> 202 Accepted`. Tiếp theo là
  dòng `mtl-worker 0.14.0 … mode=drain`, ingest, 6 lần `page.prepare → succeeded`, 3 lần `chapter.translate →
  succeeded`, `hàng đợi rỗng 20s → thoát (drain)` và `sessions/end lifetime=86.6s busy=56.3s`.
- **Chưa đạt:** chạy trên GPU L4. Lệnh `MODAL_GPU=L4 uvx modal deploy modal_app.py` và lệnh tương tự với `MODAL_GPU=T4`
  đều thoát mã 1 với lỗi đòi phương thức thanh toán. Các layer image (gồm `onnxruntime-gpu[cuda,cudnn]`) đã build thành
  công trước khi lỗi, nên phần chưa kiểm chỉ còn việc chạy CUDA thật.

### 2. Container tự tắt — đạt

- Bảng `dispatches`: cả 2 dispatch đều `ended`, với lifetime/busy lần lượt 72.9/44.7 s và 86.6/56.3 s, không dispatch
  nào `no_claim`.
- `uvx modal container list --json` trả `[]` lúc 01:05:11, tức khoảng 84 s sau `sessions/end` của lượt 1. Lượt 2 trả
  `[]` lúc 01:09:07, khoảng 116 s sau `sessions/end` lúc 01:07:11 (đã gồm `scaledown_window` 60 s).

### 3. `pnpm cost-report` chạy ra số thật, test xanh — đạt

Lệnh chạy trên DB `mtl_modal_test`:

```
$ pnpm -s cost-report
Chi phí 2026-12-03 18:09 → 2026-12-10 18:09 UTC · mọi người dùng
Trang đã xử lý: 12
LLM:  $0.0045 (vào 4950 token, ra 1200 token) → $0.0004/trang
GPU:  $0.0604 (bận 93.5s $0.0208 + rỗi 178.6s $0.0397) → $0.0050/trang
Tổng: $0.0649 → $0.0054/trang
```

`--user MODAL-TEST@example.com --days 1` lọc đúng user (email không phân biệt hoa thường), không cộng GPU rỗi và in
ghi chú về điều đó. `--from 2026-12-10 --to 2026-12-10` cho khoảng 00:00 → 00:00 hôm sau. `--from 2026-13-01` và
`--user nobody@example.com` báo lỗi rõ ràng và thoát mã khác 0.

12 trang gồm 6 trang của chương 1, chương này chỉ xong bước 1 (lý do ở mục quyết định). Số GPU tính theo đơn giá L4 dù
chạy CPU, xem phần phát hiện ngoài phạm vi.

Test `apps/api/test/cost-report.test.ts` có 9 ca: khoảng ngày, chia cho 0, lọc user, tổng ledger trong DB và tìm user.
Cả file xanh (xem mục 4).

### 4. Typecheck, test API liên quan, biome, test worker — đạt

- `lockf … nice -n 10 pnpm --filter @mtl/api typecheck` → `tsc -p tsconfig.json`, exit 0.
- `lockf … pnpm exec vitest run test/cost-report.test.ts test/dispatcher.test.ts test/budget.test.ts` →
  `Test Files 3 passed (3)`, `Tests 30 passed (30)`.
- `pnpm exec biome check .` → `Checked 533 files … No fixes applied`, không lỗi.
- Worker: `lockf … uv run --frozen pytest -q` → `454 passed, 7 skipped`. Sau khi sửa kiểu thì chạy lại
  `tests/test_drain_web.py tests/test_worker_drain.py` → `17 passed`. `ruff check` + `ruff format` → sạch;
  `mypy mtl_worker/drain_web.py tests/test_drain_web.py modal_app.py` → `Success: no issues found`.

### 5. Không còn tunnel, API dev hay container Modal do phase này bật — đạt

Đã dừng tunnel (PID 14335), API cổng 8790 (PID 30712) và runner (PID 30764) bằng SIGTERM. Sau đó
`pgrep -fl "cloudflared|modal-cost-report"` không ra gì, `lsof -iTCP:8790 -sTCP:LISTEN` trống,
`uvx modal container list --json` → `[]`, và `uvx modal app list --json` không có app nào `deployed` (3 app
`mtl-worker` đều `stopped`). Token worker test `01a26116-8de2-7163-8ab2-f32b5fc5e890` đã thu hồi (`revoked`).

**Giữ lại:**

- Volume Modal `mtl-models` (10 model + README, đã kiểm sha256 ở máy).
- Secret Modal `mtl-worker`, chứa token đã thu hồi và URL tunnel đã chết; lần sau phải tạo lại bằng `--force`.
- DB `mtl_modal_test` trên `mtl-dev-postgres-1`, gồm user `modal-test@example.com`, provider Gemini (key đã mã hoá bằng
  `SECRETS_KEY`) và 2 chương.

**Đã xoá:** file tạm trong scratchpad (env tạm, mật khẩu, token, ảnh mẫu, venv worker), DB test API của worktree
(`mtl_test_api_2d666ec2`) và `worker/.ruff_cache`.

Chi phí của cả session: khoảng $0.005 LLM (Gemini). Modal mất vài phút container CPU cộng build image, còn xa ngưỡng $5.

## Số đo (lượt CPU 4 vCPU / 8 GiB, chương lạnh)

| Mốc | Giá trị |
|---|---|
| Từ commit tới lúc tạo dispatch | 1.1 s |
| Từ dispatch tới claim đầu tiên | 14.5 s |
| Từ commit tới trang đầu xong | 30.3 s |
| `page.prepare` khi ấm, p50 | 5.7 s |
| Từ commit tới khi chương ở `review` | 75.4 s |
| LLM mỗi trang | $0.00075 |

Bảng đầy đủ nằm trong `docs/benchmarks/phase-07-prod.md`. Các chỉ tiêu GPU vẫn ghi "chưa đo".

## Quyết định đã tự chốt

- Chạy trọn đường Modal trên CPU bằng bản sao tạm ngoài repo, vì GPU bị chặn; cách này vẫn kiểm được mọi thứ trừ CUDA
  mà không thêm chế độ chỉ dùng để thử vào repo.
- Sửa lỗi `/drain` bằng app ASGI thuần thay vì chỉ bỏ `from __future__`: test được ở local mà không thêm dependency,
  image cũng nhẹ hơn.
- Đưa key AI qua slot DB (Cài đặt › AI), không đặt vào secret Modal: đây là đường production và key không nằm lại trên
  Modal.
- Dùng Gemini 2.5 Flash thay Anthropic, vì key `ANTHROPIC_API_KEY` trong `.env` trả 401 `invalid x-api-key` (đã kiểm
  bằng `GET /v1/models`). Chương 1 vì vậy kẹt `partial_failed`: bước 1 xong, bước dịch fail `auth`.
- Dùng 6 trang tự sinh (font Hiragino của macOS, bong bóng thoại tiếng Nhật dọc), vì repo không có ảnh manga thật và
  không nên gửi ảnh cá nhân trong `.data` của người dùng sang Modal.
- Giá Haiku 5.5 ($0.10/$0.50) và Gemini 2.5 Flash ($0.30/$2.50) nhập vào DB test theo bảng giá trong repo; giá Haiku
  khớp bảng giá niêm yết.
- `cost-report`: số trang lấy từ dòng `pages` (mỗi lần `page.prepare` xong); lọc theo user thì không cộng GPU rỗi;
  khoảng `[from, to)` và `--to` tính trọn ngày đó. Phần logic đặt ở `apps/api/src/billing/cost-report.ts` vì thư mục
  `scripts/` không resolve được `@mtl/db`.
- Trong mục 5 của deployment guide, xoá luôn một dòng bị lặp ở đoạn mô tả dispatcher.

## Phát hiện ngoài phạm vi

- `ANTHROPIC_API_KEY` trong `.env` gốc không còn hợp lệ, trong khi Anthropic là provider chính. Cần thay key trước khi
  chạy worker với `--provider anthropic` hoặc lặp lại phép đo bằng Haiku.
- `GPU_USD_PER_S.modal` cố định theo giá L4. Nếu người vận hành deploy `MODAL_GPU=T4` (như tài liệu gợi ý), hoặc như
  lượt CPU ở đây, ledger sẽ tính sai vì API không biết loại GPU. Nên có biến `MODAL_GPU` ở API để chọn đơn giá; tôi chưa
  làm vì GPU chưa chạy được.
- `TEST_FILES_DIR` của test API là `tmpdir()/mtl-api-test-files`, dùng chung cho mọi worktree, và `globalSetup` xoá thư
  mục này lúc bắt đầu. Hai worktree chạy test API cùng lúc ngoài khoá chung có thể làm hỏng nhau.
- Hook `scout-block` của máy chặn mọi lệnh nhắc tới `__pycache__`, nên các thư mục bytecode Python do pytest tạo trong
  `worker/` (đã gitignore) còn lại.
- Báo cáo tester ngày 20/10 (`tester-261020-1848-…`, mục 7) đã đề xuất test `drain_web`, nhưng hồi đó không làm, nên lỗi
  422 lọt qua. Giờ đã có `worker/tests/test_drain_web.py`.

## Mở khoá phần GPU (sau khi thêm thẻ ở Modal → Settings → Billing)

1. Bật tunnel tới 8790, tạo token mới (`pnpm worker-token create --kind modal`), rồi chạy
   `uvx modal secret create mtl-worker --force --from-json <file 600>` với `MTL_TOKEN`, `MTL_API_URL` (URL tunnel) và
   `MODAL_DRAIN_SECRET`.
2. `MODAL_MAX_CONTAINERS=1 uvx modal deploy worker/modal_app.py`, kiểm `curl -X POST <url>/drain` trả 401.
3. Chạy API (`DISPATCHER_ENABLED=true`, `MODAL_DRAIN_URL=<url>/drain`) và runner trên DB `mtl_modal_test`, upload 1 chương
   ≥ 5 trang, chờ container tắt, rồi chạy `pnpm cost-report` và điền bảng chỉ tiêu. Ước tính chi phí: L4 khoảng
   $0.80/giờ, một chương 6 trang khoảng 3 phút container, tức dưới $0.05.

## Câu hỏi chưa giải quyết

- Có thêm phương thức thanh toán cho workspace Modal `jhin1m` không? Đây là điều kiện duy nhất còn thiếu cho mục 1 và
  các chỉ tiêu GPU.
- Thay `ANTHROPIC_API_KEY` mới, hay đo beta bằng Gemini?
