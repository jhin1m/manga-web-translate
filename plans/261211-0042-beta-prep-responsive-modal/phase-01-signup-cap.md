# Phase 1 — Trần đăng ký `SIGNUP_MAX_USERS` + responsive màn đăng nhập

## Mục tiêu

Beta mở đăng ký tự do và tự đóng khi đủ 20 tài khoản người thường, không cần ai canh. Màn đăng nhập/đăng ký dùng tốt
trên điện thoại.

## Hành vi cần có

- Biến `.env` mới `SIGNUP_MAX_USERS` (số nguyên dương, tuỳ chọn). Không đặt thì không giới hạn, giữ nguyên hành vi cũ.
- Chỉ đếm tài khoản **không** thuộc `ADMIN_EMAILS` (so khớp không phân biệt hoa thường như code hiện có).
- Khi số tài khoản đã đếm ≥ trần, đăng ký qua web bị từ chối bằng **mã lỗi riêng** theo kiểu mã lỗi hiện có của API
  (xem cách `apps/api/src/auth.ts` chặn đăng ký khi `SIGNUP_ENABLED=false` và mã `EMAIL_PASSWORD_SIGN_UP_DISABLED`).
  Hai yêu cầu đăng ký gần như cùng lúc không được vượt trần quá 1 (chấp nhận lệch tối đa 1, hoặc khoá/đếm trong
  transaction nếu dễ làm).
- `/healthz` trường `signup` phản ánh trạng thái thật: mở, tắt, hay đã đủ suất (xem `apps/api/src/lib/health.ts`).
  Giữ tương thích với `infra/smoke.sh` (đọc `/healthz.signup`); nếu đổi dạng dữ liệu thì sửa smoke cho khớp.
- `pnpm create-user` của admin vẫn tạo tài khoản được khi đã đủ trần.
- Màn đăng nhập (`apps/web/src/routes/login.tsx`): khi đủ suất thì báo rõ (ví dụ "Đã đủ suất dùng thử" / "Beta is
  full") thay cho form đăng ký hoặc kèm thông báo; có chuỗi `vi.json` + `en.json`.
- Màn đăng nhập dùng tốt ở 390×844: không cuộn ngang, ô nhập và nút đủ lớn để chạm (≥ 44px), bàn phím ảo không che nút.

## File được sửa

`apps/api/src/env.ts`, `apps/api/src/auth.ts`, `apps/api/src/lib/health.ts`, `apps/api/src/lib/system-settings.ts`
(nếu cần), test API liên quan trong `apps/api/test/`, `apps/web/src/routes/login.tsx` và CSS riêng của nó,
`apps/web/src/i18n/messages/{vi,en}.json` (chỉ thêm key của màn đăng nhập/đăng ký), `.env.example`,
`infra/smoke.sh` (nếu cần), `apps/web/e2e/signup.spec.ts`, spec mới `apps/web/e2e/login.mobile.spec.ts`,
`docs/deployment-guide.md` (chỉ bảng biến môi trường: thêm dòng `SIGNUP_MAX_USERS`).

## Không được sửa

`apps/web/src/features/**`, `apps/web/src/app/**`, `apps/web/src/styles/**`, `worker/**`,
`apps/api/src/jobs/dispatcher.ts`, `apps/web/playwright.config.ts`.

## Kiểm tra (Done)

1. Test API: tài khoản thứ (trần + 1) bị từ chối với mã lỗi mới; tài khoản admin không bị tính; không đặt biến thì
   không giới hạn; `/healthz.signup` đúng ở cả ba trạng thái.
2. `create-user` chạy được khi đã đủ trần (test hoặc chạy tay có ghi lại lệnh).
3. E2E `signup.spec.ts` (desktop) và `login.mobile.spec.ts` (mobile) xanh; spec mobile kiểm không cuộn ngang
   (`document.documentElement.scrollWidth <= window.innerWidth`) và thông báo đủ suất.
4. `pnpm --filter @mtl/api typecheck`, `pnpm --filter @mtl/web typecheck`, `pnpm biome check apps`, unit test web xanh.
