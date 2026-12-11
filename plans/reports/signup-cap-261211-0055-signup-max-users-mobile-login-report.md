# Trần đăng ký `SIGNUP_MAX_USERS` và màn đăng nhập trên điện thoại

Phạm vi: [phase-01](../261211-0042-beta-prep-responsive-modal/phase-01-signup-cap.md). Nhánh `feat/signup-cap`, tách từ `fc3af0e`. Cả bốn mục Done đều đạt.

## Đã làm

Commit `0d24753` (API, hạ tầng, tài liệu):

- Biến mới `SIGNUP_MAX_USERS` (số nguyên dương, để trống là không giới hạn). Tài khoản thuộc `ADMIN_EMAILS` không bị tính.
- Đủ trần thì đăng ký qua web trả 400 `SIGNUP_LIMIT_REACHED`, giống nhau cho email mới và email đã có.
- Khi có đặt trần, các yêu cầu đăng ký được xử lý lần lượt nên không vượt trần khi đến cùng lúc.
- `/healthz.signup` có ba giá trị `open`, `closed`, `full`. Thêm `GET /api/auth/signup-status` trả cùng trạng thái cho web.
- `infra/smoke.sh` hiểu trạng thái `full`. Cập nhật `.env.example` và bảng biến trong `docs/deployment-guide.md`.

Commit `94d6802` (web):

- Khi đủ suất, màn đăng ký thay form bằng thông báo (vi và en). Đăng nhập vẫn dùng bình thường. Mất suất cuối trong lúc đang điền form cũng chuyển sang thông báo này.
- CSS mới `apps/web/src/routes/login.css` cho màn dưới 768px: ô nhập và nút cao ít nhất 44px, chữ ô nhập 16px, lề trên nhỏ để bàn phím ảo không che nút. Desktop giữ nguyên kiểu cũ, chỉ thêm kiểu cho khung thông báo.

## Bằng chứng cho từng mục Done

Các lệnh nặng đều chạy qua `lockf …/heavy.lock nice -n 10`.

**1. Test API** — `pnpm --filter @mtl/api exec vitest run test/signup.test.ts`: 20/20 đạt.

| Yêu cầu | Tên ca test |
|---|---|
| Tài khoản thứ trần + 1 bị từ chối bằng mã mới | `accepts accounts up to the cap, then rejects every email with its own code and creates nothing` |
| Admin không bị tính | `does not count ADMIN_EMAILS accounts, whatever their case` |
| Không đặt biến thì không giới hạn | `has no limit when the variable is unset` |
| `/healthz.signup` đúng cả ba trạng thái | `/healthz and /api/auth/signup-status report open, full and closed` |
| Đăng ký đồng thời không vượt trần (8 yêu cầu, còn 2 suất, đúng 2 thành công) | `never goes over the cap when many sign-ups arrive at once` |

**2. `create-user` khi đã đủ trần** — có ca test `the server script still creates accounts once the cap is reached`, và đã chạy tay trên một DB test dùng một lần với `SIGNUP_MAX_USERS=1`:

```
OWNER_PASSWORD=… pnpm create-user --email first@example.com    → user df427b07-… created
OWNER_PASSWORD=… pnpm create-user --email second@example.com   → user 48c05b73-… created (exit=0)
```

Trên cùng DB đó, dựng API và runner thật ở cổng 8897 rồi chạy `bash infra/smoke.sh http://127.0.0.1:8897`:

| Cấu hình | `/healthz.signup` và `signup-status` | smoke |
|---|---|---|
| bật, trần 1 | `full` | exit 0, nhận 400 `SIGNUP_LIMIT_REACHED` |
| bật, trần 10 | `open` | exit 0 |
| tắt, trần 1 | `closed` | exit 0, bị chặn 400 |

**3. E2E** — `pnpm --filter @mtl/web exec playwright test signup.spec.ts login.mobile.spec.ts`: 7/7 đạt trên commit cuối (3 desktop, 4 mobile). Spec mobile kiểm `scrollWidth <= innerWidth`, chiều cao ≥ 44px, nút gửi còn thấy khi viewport co còn 390×484 (mô phỏng bàn phím ảo), và thông báo đủ suất bằng vi và en.

Spec trong repo giả lập trạng thái `full` bằng `page.route`. Ngoài ra đã chạy một spec tạm (không commit) với server thật `SIGNUP_MAX_USERS=2`: `signup-status` trả `full`, `POST /api/auth/sign-up/email` trả `400 {"code":"SIGNUP_LIMIT_REACHED"}`, và đã xem ảnh chụp màn hình thông báo.

**4. Gate**

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @mtl/api typecheck` | exit 0 |
| `pnpm --filter @mtl/web typecheck` | exit 0 |
| `pnpm biome check apps` | 469 file, không lỗi |
| `pnpm --filter @mtl/web test` | 67 file, 648 test đạt |
| `pnpm --filter @mtl/api test:unit` | 21 file, 211 test đạt |
| `pnpm --filter @mtl/api test` | 72 file, 773 đạt, 1 bỏ qua |

Sau lượt chạy toàn bộ test API có sửa đúng một dòng (`endsWith` thành `includes` khi nhận diện đường dẫn đăng ký). Đã chạy lại `signup.test.ts`, typecheck API, biome và hai spec e2e; không chạy lại toàn bộ test API. Không chạy toàn bộ e2e vì phase chỉ yêu cầu hai spec này.

## Quyết định tự chốt

- Thêm `GET /api/auth/signup-status` ngay trong `auth.ts`, vì Vite dev không proxy `/healthz` còn `app.ts` và `vite.config.ts` nằm ngoài danh sách được sửa.
- Chống vượt trần bằng hàng đợi trong bộ nhớ, vì API chạy một process. Nếu sau này chạy nhiều process thì cần khoá ở DB.
- Tài khoản bị khoá vẫn tính vào trần, vì phase chỉ loại trừ admin.
- Đăng ký đang tắt thì báo `closed` kể cả khi đã đủ trần, để thông báo đúng lý do chính.
- Không đếm được tài khoản (DB lỗi) thì `/healthz.signup` báo `closed`.

## Phát hiện ngoài phạm vi

- `docs/deployment-guide.md`, mục smoke trong checklist nâng cấp, vẫn ghi `signup: "open" | "closed"`. Phase chỉ cho sửa bảng biến môi trường.
- `apps/api/vitest.config.ts` và `apps/web/e2e/env.ts` chưa ghim `SIGNUP_MAX_USERS=""`. Nếu `.env` gốc của ai đó đặt biến này, các test đăng ký cũ có thể đỏ. Nên thêm một dòng ở mỗi file.
- Test API tạo thư mục `mtl-disk-*` trong `$TMPDIR` mà không xoá; hiện đã tích hơn hai trăm thư mục.
- Chưa có xác thực email nên bot có thể chiếm hết suất (chỉ có rate limit 5 lần/giờ/IP). Khi mở beta nên theo dõi danh sách tài khoản.
- Runbook beta cần ghi `SIGNUP_MAX_USERS=20`.

## Dọn dẹp

- Đã tắt API và runner ở cổng 8897; server dev ở 8787, 8788, 5180 không bị đụng tới.
- Đã xoá DB `mtl_test_api_5692648d`, DB dùng một lần `mtl_test_signupcap_manual`, `apps/web/test-results`, `apps/web/e2e/.state.json`, spec tạm và file trong scratchpad của session.
- Cố ý để lại các thư mục tạm dùng chung trong `$TMPDIR` (gồm `mtl-disk-*`), vì session khác có thể đang dùng.
- Đã tải Chromium cho Playwright vào `~/Library/Caches/ms-playwright` (máy chưa có); giữ lại cho các session khác.
