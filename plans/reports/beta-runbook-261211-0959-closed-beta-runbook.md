# Báo cáo beta-runbook — runbook beta kín (11/12/2026)

## Đã làm

Viết `docs/cloud/beta-runbook.md` (371 dòng, đủ 9 mục) trong repo private, commit `1cb4641` trên `main`, chưa push.
`docs/cloud/README.md` đã có sẵn dòng trỏ tới file này trong bảng tài liệu nên không sửa.

## Bằng chứng cho từng mục Done

### 1. Đủ 9 mục, link tới repo public đúng file và tiêu đề

`grep -nE "^## [1-9]\." docs/cloud/beta-runbook.md`:

```
13:## 1. Kiến trúc và chi phí mỗi tháng
49:## 2. Chọn VPS
69:## 3. Các bước deploy
119:## 4. `.env` cho beta
185:## 5. Modal
246:## 6. Key AI
260:## 7. Vận hành beta
314:## 8. Checklist trước khi mời người test
345:## 9. Trước khi thu tiền (chưa làm trong beta)
```

Link được kiểm bằng một script Python tạm: lấy mọi link trong runbook, mở file tương ứng trong worktree tích hợp
(`bb7bc23`), tạo slug từ các tiêu đề rồi so với anchor. Kết quả: `25 link kiem, 0 loi`. Các link tới repo public:

| File | Tiêu đề khớp |
|---|---|
| `docs/deployment-guide.md` | (cả file), mục 1–8 và `### Khoá / mở tài khoản` |
| `docs/job-queue-worker.md` | `## Nhà cung cấp AI do admin cấu hình` |
| `docs/editor.md` | `## Điện thoại và tablet (cảm ứng)` |
| `docs/benchmarks/phase-07-prod.md` | `## Chạy thử CPU (11/12/2026)`, `## Đo chi phí` |

### 2. Không có secret hay email thật

`grep -nE "sk-|AIza|@gmail" docs/cloud/ -r --include='*.md'` không in dòng nào, `exit=1`.

Tìm mọi chuỗi dạng email trong runbook chỉ ra `admin@example.com` (2 chỗ, placeholder) và `git@github.com` (URL SSH).

### 3. Commit trên `main` của repo private, không push

```
$ git log --oneline -2
1cb4641 docs(cloud): add the closed beta runbook for a small VPS and Modal GPUs
1f0c0f7 docs(cloud): explain the one-way flow from the public repo and the cloud repo rules
$ git status -sb
## main...origin/main [ahead 1]
```

## Quyết định tự chốt

- `GLOBAL_MONTHLY_USD=50`: đủ cho kịch bản ít dùng và vẫn chặn được chi phí bất thường.
- Runbook dặn deploy lần đầu với `DISPATCHER_ENABLED=false` và `SIGNUP_ENABLED=false`, còn `.env` mẫu giữ `true` theo
  brief: Modal chưa có URL ở lần đầu, và chưa nên mở đăng ký trước khi qua checklist.
- Dùng link GitHub `blob/main` thay vì đường dẫn tương đối, vì runbook nằm ở repo khác với phần lớn tài liệu được dẫn.
- Chi phí ghi thành khoảng kèm giả định, vì GPU chưa đo và chưa đo bằng Anthropic.
- Giá VPS lấy từ trang Hetzner (tra 11/12/2026). Trang Vultr trả 403 nên giá Vultr ghi rõ là từ bên thứ ba.

## Chưa kiểm được

- Chưa chạy bước nào trên VPS hay Modal thật. Các lệnh trong runbook dựa trên mã, `deployment-guide.md` và báo cáo
  của lượt Modal CPU.
- Việc `deploy.sh` dừng ở bước restart trong lần deploy đầu là suy từ mã, runbook cũng ghi như vậy.
- Link `blob/main` chỉ đúng trên GitHub sau khi `integrate/beta-prep` được merge vào `main` public và push. Một số nội
  dung được dẫn (mục cảm ứng, số đo CPU) hiện chỉ có trong worktree tích hợp.
- Repo private cần merge upstream sau đó thì mới có `SIGNUP_MAX_USERS`, `cost-report` và bản sửa `/drain`. Bước 1 của
  runbook đã dặn đồng bộ.

## Phát hiện ngoài phạm vi (không sửa)

- Trang giá Modal ngày 11/12/2026 ghi L4 là $0.000206/giây, còn `GPU_USD_PER_S.modal` trong
  `apps/api/src/billing/prices.ts` là $0.000222. Ledger đang tính cao hơn khoảng 8%. Có thể gộp vào issue #5.
- `deployment-guide.md` §4 bảo symlink unit systemd "sau deploy đầu tiên", nhưng không nói `deploy.sh` lần đầu sẽ lỗi ở
  `systemctl restart` vì chưa có unit.
- `deployment-guide.md` §2 không ghi `GLOBAL_MONTHLY_USD` là bắt buộc ở production, trong khi `env.ts` từ chối khởi
  động nếu thiếu.
- `deployment-guide.md` §2 vẫn dặn giữ `SIGNUP_ENABLED=false` ở production tới khi có xác thực email. Beta kín mở đăng
  ký có trần là ngoại lệ đã chốt, nên có thể cần một câu ghi chú ở repo public.
- App không có cách xoá tài khoản, và tài khoản bị khoá vẫn tính vào `SIGNUP_MAX_USERS`. Muốn bù suất bị bot chiếm chỉ
  còn cách tăng trần.
- Hetzner báo CX23 và CAX11 tạm hết hàng vào ngày tra.

## Dọn dẹp

Không bật server, tunnel hay process nào. Không đụng cổng 8787, 8788, 5180 và DB `mtl`. File tạm duy nhất là script
kiểm link trong scratchpad của session, đã xoá.

## Câu hỏi chưa giải quyết

- Không có.
