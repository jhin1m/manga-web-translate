import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Cổng riêng cho e2e, không đụng `pnpm dev` (5180/8787) → chạy song song được. Đổi qua E2E_WEB_PORT / E2E_API_PORT.
 */
export const API_PORT = Number(process.env.E2E_API_PORT ?? 8797);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5181);
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const API_URL = `http://localhost:${API_PORT}`;
/** Link file ký `/files/…` là tương đối API: code Node (fetch) cần ghép với địa chỉ API. */
export const fileUrl = (u: string) => new URL(u, API_URL);

/** DB riêng cho e2e (tên phải chứa "test" — resetTestDatabase từ chối DB khác). */
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://mtl:mtl@localhost:5442/mtl_test_e2e";

/** Người dùng seed (seed.ts) — cũng là tài khoản dev auto-login của API e2e. */
export const E2E_OWNER = { email: "owner-e2e@example.com", password: "e2e-password-123" };

/** Người dùng thường (không thuộc ADMIN_EMAILS) — kiểm quyền admin. Seed trực tiếp, không đăng ký qua UI. */
export const E2E_PLAIN = { email: "plain-e2e@example.com", password: "e2e-password-123" };

/** Người dùng thường để admin khoá / mở trong e2e (không dùng chung với spec khác). */
export const E2E_VICTIM = { email: "victim-e2e@example.com", password: "e2e-password-123" };

export const E2E_ENV = {
  DATABASE_URL: E2E_DATABASE_URL,
  // Thư mục file riêng (không lẫn `.data/files` của `pnpm dev`).
  FILES_DIR: join(tmpdir(), "mtl-e2e-files"),
  API_PORT: String(API_PORT),
  BETTER_AUTH_URL: WEB_URL,
  WEB_ORIGIN: WEB_URL,
  // Dev auto-login = owner seed (ghi đè DEV_AUTO_LOGIN_* của .env dev; loadRootEnv chỉ nạp biến chưa đặt).
  DEV_AUTO_LOGIN_EMAIL: E2E_OWNER.email,
  DEV_AUTO_LOGIN_PASSWORD: E2E_OWNER.password,
  // Owner seed là admin duy nhất.
  ADMIN_EMAILS: E2E_OWNER.email,
  // Khoá mã hoá key provider AI (cố định cho e2e, không lấy từ .env dev).
  SECRETS_KEY: "CQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQk=",
  // Mở đăng ký cho signup.spec (bật thì bắt buộc 2 hạn mức; đặt cao để không chặn job của worker giả).
  SIGNUP_ENABLED: "true",
  // Không giới hạn số tài khoản (spec đủ suất tự giả lập bằng page.route), dù `.env` dev có đặt trần.
  SIGNUP_MAX_USERS: "",
  GLOBAL_DAILY_USD: "1000",
  USER_DAILY_USD: "1000",
};

export const STATE_FILE = fileURLToPath(new URL("./.state.json", import.meta.url));

export type E2EState = {
  userId: string;
  seriesId: string;
  email: string;
  password: string;
  token: string;
  plain: { email: string; password: string };
};
