# Phase 5 — Runbook beta kín (repo private `manga-web-translate-cloud`)

## Mục tiêu

Một tài liệu đủ để chủ dự án tự deploy beta kín sau này mà không cần hỏi lại: VPS nhỏ cho web/API/DB + worker GPU
Modal theo giây, mở đăng ký tự do và tự đóng ở 20 tài khoản, tiền AI do chủ dự án trả, có hạn mức.

## Đầu vào (đọc trước)

- Repo public ở trạng thái mới nhất của đợt này: worktree `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-wt/integration`
  (nhánh `integrate/beta-prep`): `docs/deployment-guide.md` (runbook production chung: VPS, Caddy, systemd, backup,
  Modal), `docs/benchmarks/phase-07-prod.md` (số đo thật lượt Modal), `.env.example`, `worker/modal_app.py`,
  `scripts/cost-report.ts`, `docs/design-guidelines.md` mục Responsive, `docs/editor.md` mục điện thoại/tablet.
- Báo cáo: `plans/reports/signup-cap-261211-0055-*.md`, `plans/reports/modal-cost-261211-0114-*.md`,
  `plans/reports/resp-editor-261211-0124-*.md`, `plans/reports/resp-app-261211-0120-*.md` trong worktree trên.
- `docs/cloud/README.md` trong repo private (quy tắc một chiều, license, font).

## Nội dung `docs/cloud/beta-runbook.md` (repo private)

1. Tổng quan kiến trúc beta và chi phí dự kiến mỗi tháng (VPS + Modal + AI), ghi rõ con số nào là ước tính.
2. Chọn VPS: 2–4 GB RAM là đủ vì worker chạy trên Modal. Gợi ý cụ thể 2–3 lựa chọn (ví dụ Hetzner CX23/CAX11, kèm
   lựa chọn gần Việt Nam như Singapore), ghi rõ "giá tham khảo, kiểm lại trên trang nhà cung cấp trước khi mua". Không
   bịa giá chính xác: nếu tra web thì ghi nguồn và ngày tra.
3. Các bước deploy theo thứ tự, **dẫn link** tới mục tương ứng của `docs/deployment-guide.md` ở repo public thay vì
   chép lại; chỉ viết chi tiết phần riêng của beta.
4. `.env` mẫu cho beta (không có secret thật, dùng placeholder): `SIGNUP_ENABLED=true`, `SIGNUP_MAX_USERS=20`,
   `USER_DAILY_USD=1`, `GLOBAL_DAILY_USD=5`, `GLOBAL_MONTHLY_USD` gợi ý, `ADMIN_EMAILS`, `DISPATCHER_ENABLED=true`,
   `MODAL_*` (`MODAL_MAX_CONTAINERS` khớp `modal_app.py`), `SECRETS_KEY`, `BETTER_AUTH_*`, `FILES_DIR`, cảnh báo.
5. Modal: gắn phương thức thanh toán (deploy GPU đòi), volume `mtl-models`, secret `mtl-worker` (tạo lại bằng
   `--force` với token + URL thật), `modal deploy`, kiểm `/drain` trả 401 khi không ký; GPU L4 mặc định và lưu ý ledger
   đang tính theo giá L4 (issue #5 ở repo public).
6. Key AI: nhập qua Cài đặt › AI (mã hoá bằng `SECRETS_KEY`), provider chính Anthropic.
7. Vận hành beta: theo dõi `/healthz.signup` (`open`/`full`/`closed`), danh sách tài khoản (bot có thể chiếm suất vì
   chưa xác thực email), đóng khẩn cấp (`SIGNUP_ENABLED=false` + restart), kill-switch `GLOBAL_DAILY_USD=0`,
   `pnpm cost-report` hằng tuần để lấy giá vốn/trang, backup.
8. Checklist trước khi mời người test: smoke trên điện thoại thật (Safari iOS + Chrome Android: bàn phím ảo, chạm đúp,
   chụm zoom trong editor), một chương dịch trọn qua GPU, cost-report ra số.
9. Checklist trước khi thu tiền (chưa làm trong beta): thay font thương mại, CLA, xác thực email, thanh toán.

## File được sửa

Chỉ trong repo private `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-cloud`: `docs/cloud/beta-runbook.md`
(mới), `docs/cloud/README.md` (chỉ nếu cần sửa bảng tài liệu). Không sửa file lõi nào của repo private; không sửa gì
trong repo public hay worktree tích hợp.

## Kiểm tra (Done)

1. `docs/cloud/beta-runbook.md` có đủ 9 mục trên; mọi link tới repo public trỏ đúng tên file và tiêu đề mục đang có
   (kiểm bằng grep tiêu đề trong worktree tích hợp).
2. Không có secret hay email thật trong tài liệu (`grep -nE "sk-|AIza|@gmail" docs/cloud/` rỗng).
3. Commit trên `main` của repo private (không push — điều phối sẽ push sau khi đồng bộ upstream).
