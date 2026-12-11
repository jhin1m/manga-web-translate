# Phase 7 — đo production (Modal + VPS)

> **Trạng thái (11/12/2026): GPU CHƯA ĐO.** Workspace Modal chưa có phương thức thanh toán nên `modal deploy` từ chối
> mọi function GPU (L4 và T4: `Please add a payment method to use … GPU functions`). Đường Modal đã chạy thật end-to-end
> trên **CPU** (bảng "Chạy thử CPU" bên dưới) để kiểm mọi thứ trừ GPU. Owner thêm thẻ ở Modal → Settings → Billing rồi
> chạy lại theo [deployment-guide.md](../deployment-guide.md#5-modal-worker) và điền bảng chỉ tiêu.

| Chỉ tiêu | Ngưỡng | Kết quả | Ghi chú |
|---|---|---|---|
| Cold start → trang đầu xong (Modal L4) | ≤ 40 s | chưa đo (GPU bị chặn) | CPU: 30.3 s, xem dưới |
| Ấm: giai đoạn 1 p50 | ≤ 10 s/trang | chưa đo (GPU bị chặn) | CPU: 5.7 s/trang |
| Chi phí GPU lô 200 trang (gồm `gpu_idle_seconds`) | ≤ $1/1000 trang | chưa đo | `pnpm cost-report --from <ngày> --to <ngày>`, dòng `GPU Modal` |
| Cold start 90 s | chỉ 1 dispatch | đạt ở test tự động | `apps/api/test/dispatcher.test.ts`; chạy thật: 1 dispatch/chương |
| Golden set qua Modal so Phase 1 | không kém Phase 1 | chưa đo | `mtl bench` |
| Chương KO thứ 2 | — | chưa đo | |

## Chạy thử CPU (11/12/2026)

Cùng image, volume `mtl-models`, secret `mtl-worker`, dispatcher thật (`MODAL_MAX_CONTAINERS=1`) và API dev mở ra ngoài
bằng `cloudflared` quick tunnel; chỉ đổi function `drain` sang `cpu=4, memory=8 GiB`, `MTL_ORT_PROVIDERS=CPUExecutionProvider`,
`MTL_ORT_STRICT=0` (bản sao tạm của `modal_app.py`, không commit). Chương 6 trang tự sinh (1000×1440, bong bóng thoại
tiếng Nhật dọc; repo không có ảnh manga thật), OCR `manga_ocr` local, dịch `gemini-2.5-flash` (key Anthropic của máy
dev không hợp lệ). Chương lạnh (container trước đã tắt):

| Mốc | Thời gian |
|---|---|
| commit → dispatch tạo | 1.1 s |
| dispatch → claim đầu tiên (container khởi động + nạp model) | 14.5 s |
| commit → trang đầu xong `page.prepare` | 30.3 s (ingest 5.9 s + prepare đầu 8.0 s) |
| `page.prepare` khi ấm (5 trang) | 5.5–7.2 s, p50 5.7 s |
| `chapter.translate` (3 lô) | 5.8 / 4.8 / 1.9 s |
| commit → chương `review` (6/6 trang `ready`) | 75.4 s |
| phiên container | lifetime 86.6 s, bận 56.3 s → `gpu_idle_seconds` 90.3 s (+ `MODAL_SCALEDOWN_S` 60) |
| `sessions/end` → `modal container list` rỗng | 84–116 s (2 lượt) |

Ledger chương này: LLM 4 950 token vào + 1 200 ra = $0.0045 (**$0.00075/trang**, giá Gemini 2.5 Flash $0.30/$2.50
mỗi 1M token). `gpu_seconds` của job = 52.6 s, GPU rỗi 90.3 s — ledger tính theo đơn giá L4 ($0.000222/s) bất kể phần
cứng, nên số tiền GPU của lượt CPU **không phải** giá vốn thật (Modal tính CPU + RAM, thấp hơn). Với chương ngắn,
GPU rỗi (20 s chờ hàng đợi + 60 s scaledown + nạp model) lớn hơn thời gian bận: giá GPU mỗi trang chỉ có nghĩa khi đo
trên lô dài (200 trang).

## Đo chi phí

```bash
pnpm cost-report                                  # 7 ngày gần nhất, mọi người dùng, gồm GPU rỗi
pnpm cost-report --from 2026-12-01 --to 2026-12-10   # khoảng ngày UTC, gồm cả ngày --to
pnpm cost-report --user a@example.com             # 1 người dùng (không gồm GPU rỗi — chi phí nền tảng)
```

In số trang đã xử lý (dòng `pages`: mỗi lần `page.prepare` xong), tổng và trung bình mỗi trang tách LLM
(`llm_tokens_in/out`) và GPU (`gpu_seconds` + `gpu_idle_seconds`).

Trang và GPU bận tách theo nơi chạy của job (`jobs.dispatch_id`: có giá trị = Modal, null = worker Mac):

- **GPU/trang** = (GPU bận của job Modal + GPU rỗi) / số trang chạy trên Modal. Chỉ tiêu "≤ $1/1000 trang" đọc ở dòng
  `GPU Modal`.
- Phần worker Mac (đơn giá GPU 0) in ở dòng `Mac`, không tính vào GPU/trang.
- **LLM/trang** chia cho mọi trang; số "mỗi trang Modal" ở dòng `Tổng` = LLM/trang + GPU/trang.
- Job đã bị xoá (xoá chương, series) không còn biết chạy ở đâu: in ở dòng `Không rõ nơi chạy` và không tính vào
  GPU/trang, trong khi GPU rỗi vẫn tính đủ. Đừng xoá chương của lô đo trước khi chạy báo cáo.
- `dispatch_id` là của lần claim gần nhất: job chạy lại ở nơi khác được tính trọn cho nơi sau. Muốn số sạch thì tắt
  worker Mac trong lúc đo.

Truy vấn thô:

```sql
select kind, sum(quantity) q, sum(cost_usd) usd
from usage_ledger where created_at >= '<bắt đầu lô>' group by kind;
```
