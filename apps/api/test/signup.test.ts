/**
 * Đăng ký email/mật khẩu theo cờ SIGNUP_ENABLED: tắt → chặn trước bước tra email (email mới / đã có cùng phản hồi),
 * bật → tạo được, email trùng không lộ (không 422 riêng), rate limit 5 lần/giờ/IP; `createUser` (script) luôn tạo
 * được; SIGNUP_ENABLED=true thiếu hạn mức → env không parse. SIGNUP_MAX_USERS: đủ trần → SIGNUP_LIMIT_REACHED,
 * email admin và tài khoản bị khoá không bị tính, chỉ POST đăng ký xếp hàng (GET/HEAD như khi không đặt trần),
 * `/healthz.signup` + `/api/auth/signup-status` báo open | closed | full.
 */
import { user } from "@mtl/db";
import { count, eq, isNull } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAuth } from "../src/auth.ts";
import { env, parseEnv } from "../src/env.ts";
import { createUser } from "../src/lib/create-user.ts";
import { call, db, PASSWORD, signIn, uniq } from "./helpers.ts";

type AuthInstance = ReturnType<typeof createAuth>;

function signUp(a: AuthInstance, email: string, ip = "203.0.113.1") {
  return a.handler(
    new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: env.WEB_ORIGIN, "x-real-ip": ip },
      body: JSON.stringify({ email, password: PASSWORD, name: "Lan" }),
    }),
  );
}

const outcome = async (res: Response) => ({ status: res.status, body: (await res.json()) as Record<string, unknown> });

describe("sign-up disabled (default)", () => {
  const off = createAuth({ isSignupEnabled: async () => false });

  it("blocks new and existing emails with the same response (no account enumeration)", async () => {
    const existing = `${uniq("exists")}@example.com`;
    await createUser({ email: existing, name: "Có sẵn", password: PASSWORD });
    const fresh = await outcome(await signUp(off, `${uniq("new")}@example.com`));
    const dup = await outcome(await signUp(off, existing));
    expect(fresh.status).toBe(400);
    expect(fresh.body.code).toBe("EMAIL_PASSWORD_SIGN_UP_DISABLED");
    expect(dup).toEqual(fresh);
  });

  it("the server script still creates accounts that can sign in", async () => {
    expect(env.SIGNUP_ENABLED).toBe(false);
    const email = `${uniq("script")}@example.com`;
    await createUser({ email, name: "Script", password: PASSWORD });
    await expect(signIn(email)).resolves.toContain("session_token");
    await expect(createUser({ email, name: "Lại", password: PASSWORD })).rejects.toThrow(/đã tồn tại/);
  });
});

describe("sign-up enabled", () => {
  it("creates the user without a session; a duplicate email gets the same shape (no 422)", async () => {
    const on = createAuth({ isSignupEnabled: async () => true });
    const email = `${uniq("open")}@example.com`;
    const first = await signUp(on, email, "203.0.113.10");
    expect(first.status).toBe(200);
    expect(first.headers.getSetCookie()).toEqual([]);
    const created = (await first.json()) as { token: string | null; user: { email: string } };
    expect(created).toMatchObject({ token: null, user: { email } });
    await expect(signIn(email)).resolves.toContain("session_token");

    const dup = await signUp(on, email, "203.0.113.11");
    expect(dup.status).toBe(200);
    expect((await dup.json()) as { token: null }).toMatchObject({ token: null, user: { email } });
  });

  it("always rejects ADMIN_EMAILS addresses (any case/spacing) without creating a user; others still register", async () => {
    const on = createAuth({ isSignupEnabled: async () => true });
    const email = `${uniq("boss")}@example.com`;
    env.ADMIN_EMAILS.push(`  ${email.toUpperCase()} `);
    for (const attempt of [email, email.toUpperCase(), ` ${email} `]) {
      const res = await outcome(await signUp(on, attempt, "203.0.113.20"));
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("EMAIL_PASSWORD_SIGN_UP_DISABLED");
    }
    await expect(signIn(email)).rejects.toThrow();
    const rows = await db.select().from(user).where(eq(user.email, email));
    expect(rows).toEqual([]);

    const ok = await signUp(on, `${uniq("regular")}@example.com`, "203.0.113.21");
    expect(ok.status).toBe(200);
    // Script tạo tài khoản không qua HTTP nên vẫn tạo được admin.
    await expect(createUser({ email, name: "Admin", password: PASSWORD })).resolves.toBeDefined();
    await expect(signIn(email)).resolves.toContain("session_token");
  });

  it("rate limits /sign-up/email to 5 per hour per IP", async () => {
    const on = createAuth({ isSignupEnabled: async () => true, rateLimitEnabled: true });
    const ip = "198.51.100.7";
    for (let i = 0; i < 5; i++) expect((await signUp(on, `${uniq("rl")}@example.com`, ip)).status).toBe(200);
    expect((await signUp(on, `${uniq("rl")}@example.com`, ip)).status).toBe(429);
    // IP khác không bị ảnh hưởng.
    expect((await signUp(on, `${uniq("rl")}@example.com`, "198.51.100.8")).status).toBe(200);
  });

  it("never rate limits session reads, however often a page asks", async () => {
    const on = createAuth({ isSignupEnabled: async () => true, rateLimitEnabled: true });
    const getSession = () =>
      on.handler(
        new Request(`${env.BETTER_AUTH_URL}/api/auth/get-session`, {
          headers: { origin: env.WEB_ORIGIN, "x-real-ip": "198.51.100.9" },
        }),
      );
    // Quá mức mặc định 100 lần / cửa sổ 10s của better-auth.
    const statuses = new Set<number>();
    for (let i = 0; i < 150; i++) statuses.add((await getSession()).status);
    expect([...statuses]).toEqual([200]);
  });
});

describe("sign-up toggled at runtime", () => {
  const prev = { signup: env.SIGNUP_ENABLED, user: env.USER_DAILY_USD, global: env.GLOBAL_DAILY_USD };
  afterEach(() => {
    env.SIGNUP_ENABLED = prev.signup;
    env.USER_DAILY_USD = prev.user;
    env.GLOBAL_DAILY_USD = prev.global;
  });

  const setLimits = (v: { user?: number; global?: number; signup: boolean }) => {
    env.USER_DAILY_USD = v.user;
    env.GLOBAL_DAILY_USD = v.global;
    env.SIGNUP_ENABLED = v.signup;
  };

  it("the default instance reads env per request: open with both limits, closed the moment it is switched off", async () => {
    const auth = createAuth();
    setLimits({ user: 1, global: 10, signup: true });
    const open = await signUp(auth, `${uniq("rt")}@example.com`, "203.0.113.30");
    expect(open.status).toBe(200);

    setLimits({ user: 1, global: 10, signup: false });
    const existing = `${uniq("rt-dup")}@example.com`;
    await createUser({ email: existing, name: "Có sẵn", password: PASSWORD });
    const fresh = await outcome(await signUp(auth, `${uniq("rt")}@example.com`, "203.0.113.31"));
    const dup = await outcome(await signUp(auth, existing, "203.0.113.32"));
    expect(fresh).toMatchObject({ status: 400, body: { code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" } });
    expect(dup).toEqual(fresh);
  });

  it("treats a missing limit as closed even when switched on", async () => {
    const auth = createAuth();
    setLimits({ user: 1, signup: true });
    expect((await signUp(auth, `${uniq("rt")}@example.com`, "203.0.113.33")).status).toBe(400);
    setLimits({ global: 10, signup: true });
    expect((await signUp(auth, `${uniq("rt")}@example.com`, "203.0.113.35")).status).toBe(400);
    setLimits({ user: 1, global: 10, signup: true });
    expect((await signUp(auth, `${uniq("rt")}@example.com`, "203.0.113.36")).status).toBe(200);
  });

  it("an admin email is rejected even while sign-up is open at runtime", async () => {
    const auth = createAuth();
    setLimits({ user: 1, global: 10, signup: true });
    const email = `${uniq("boss")}@example.com`;
    env.ADMIN_EMAILS.push(email);
    expect((await signUp(auth, email, "203.0.113.37")).status).toBe(400);
    expect(await db.select().from(user).where(eq(user.email, email))).toEqual([]);
  });

  it("fails closed when the setting cannot be read: 500 and no user is created", async () => {
    const auth = createAuth({
      isSignupEnabled: async () => {
        throw new Error("db unreachable");
      },
    });
    const email = `${uniq("fc")}@example.com`;
    const res = await signUp(auth, email, "203.0.113.38");
    expect(res.status).toBe(500);
    expect(await db.select().from(user).where(eq(user.email, email))).toEqual([]);
  });

  it("rate limit (when on) answers 429 after 5 attempts per IP even while sign-up is closed", async () => {
    const auth = createAuth({ isSignupEnabled: async () => false, rateLimitEnabled: true });
    const ip = "198.51.100.40";
    for (let i = 0; i < 5; i++) expect((await signUp(auth, `${uniq("rl")}@example.com`, ip)).status).toBe(400);
    expect((await signUp(auth, `${uniq("rl")}@example.com`, ip)).status).toBe(429);
  });

  it("the default instance has rate limiting off under NODE_ENV=test", async () => {
    const auth = createAuth({ isSignupEnabled: async () => false });
    const ip = "198.51.100.41";
    const statuses = new Set<number>();
    for (let i = 0; i < 8; i++) statuses.add((await signUp(auth, `${uniq("rl")}@example.com`, ip)).status);
    expect([...statuses]).toEqual([400]);
  });
});

describe("sign-up cap (SIGNUP_MAX_USERS)", () => {
  const prev = {
    signup: env.SIGNUP_ENABLED,
    user: env.USER_DAILY_USD,
    global: env.GLOBAL_DAILY_USD,
    max: env.SIGNUP_MAX_USERS,
  };
  beforeEach(() => {
    env.SIGNUP_ENABLED = true;
    env.USER_DAILY_USD = 1;
    env.GLOBAL_DAILY_USD = 10;
    env.SIGNUP_MAX_USERS = undefined;
  });
  afterEach(() => {
    env.SIGNUP_ENABLED = prev.signup;
    env.USER_DAILY_USD = prev.user;
    env.GLOBAL_DAILY_USD = prev.global;
    env.SIGNUP_MAX_USERS = prev.max;
  });

  /** DB test dùng chung giữa các file → trần đặt tương đối so với số tài khoản đang có. */
  const userCount = async () => (await db.select({ n: count() }).from(user).where(isNull(user.disabledAt)))[0]?.n ?? 0;
  const healthSignup = async () => ((await (await call("/healthz")).json()) as { signup: string }).signup;
  const statusSignup = async () =>
    ((await (await call("/api/auth/signup-status")).json()) as { signup: string }).signup;

  it("accepts accounts up to the cap, then rejects every email with its own code and creates nothing", async () => {
    const auth = createAuth();
    const before = await userCount();
    env.SIGNUP_MAX_USERS = before + 1;
    const last = `${uniq("cap-last")}@example.com`;
    expect((await signUp(auth, last, "203.0.113.50")).status).toBe(200);

    const over = `${uniq("cap-over")}@example.com`;
    const fresh = await outcome(await signUp(auth, over, "203.0.113.51"));
    expect(fresh).toMatchObject({ status: 400, body: { code: "SIGNUP_LIMIT_REACHED" } });
    expect(await outcome(await signUp(auth, last, "203.0.113.52"))).toEqual(fresh);
    expect(await db.select().from(user).where(eq(user.email, over))).toEqual([]);
    expect(await userCount()).toBe(before + 1);
    await expect(signIn(last)).resolves.toContain("session_token");
  });

  it("does not count ADMIN_EMAILS accounts, whatever their case", async () => {
    const auth = createAuth();
    const before = await userCount();
    const boss = `${uniq("cap-boss")}@example.com`;
    await createUser({ email: boss, name: "Admin", password: PASSWORD });
    env.SIGNUP_MAX_USERS = before + 1;
    expect(await healthSignup()).toBe("full");

    env.ADMIN_EMAILS.push(` ${boss.toUpperCase()} `);
    expect(await healthSignup()).toBe("open");
    expect((await signUp(auth, `${uniq("cap")}@example.com`, "203.0.113.53")).status).toBe(200);
    expect((await signUp(auth, `${uniq("cap")}@example.com`, "203.0.113.54")).status).toBe(400);
  });

  it("does not count disabled accounts: locking one frees its slot", async () => {
    const auth = createAuth();
    const before = await userCount();
    const junk = `${uniq("cap-junk")}@example.com`;
    await createUser({ email: junk, name: "Rác", password: PASSWORD });
    env.SIGNUP_MAX_USERS = before + 1;
    expect(await healthSignup()).toBe("full");

    await db.update(user).set({ disabledAt: new Date() }).where(eq(user.email, junk));
    expect(await healthSignup()).toBe("open");
    expect((await signUp(auth, `${uniq("cap")}@example.com`, "203.0.113.55")).status).toBe(200);
    expect((await signUp(auth, `${uniq("cap")}@example.com`, "203.0.113.56")).status).toBe(400);
  });

  it.each(["GET", "HEAD"])("%s on the sign-up path answers the same with and without a cap", async (method) => {
    const without = await call("/api/auth/sign-up/email", { method });
    expect(without.status).toBe(404);
    env.SIGNUP_MAX_USERS = 1000;
    const capped = await call("/api/auth/sign-up/email", { method });
    expect(capped.status).toBe(without.status);
    expect(await capped.text()).toBe(await without.text());
  });

  it("has no limit when the variable is unset", async () => {
    const auth = createAuth();
    for (let i = 0; i < 3; i++) {
      expect((await signUp(auth, `${uniq("nocap")}@example.com`, `203.0.113.${60 + i}`)).status).toBe(200);
    }
    expect(await healthSignup()).toBe("open");
  });

  it("never goes over the cap when many sign-ups arrive at once", async () => {
    const auth = createAuth();
    const before = await userCount();
    env.SIGNUP_MAX_USERS = before + 2;
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => signUp(auth, `${uniq("race")}@example.com`, `203.0.113.${70 + i}`)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 400, 400, 400, 400, 400, 400]);
    expect(await userCount()).toBe(before + 2);
  });

  it("the server script still creates accounts once the cap is reached", async () => {
    env.SIGNUP_MAX_USERS = 1;
    await createUser({ email: `${uniq("cap-a")}@example.com`, name: "A", password: PASSWORD });
    const email = `${uniq("cap-b")}@example.com`;
    await createUser({ email, name: "B", password: PASSWORD });
    expect(await healthSignup()).toBe("full");
    await expect(signIn(email)).resolves.toContain("session_token");
  });

  it("/healthz and /api/auth/signup-status report open, full and closed", async () => {
    env.SIGNUP_MAX_USERS = (await userCount()) + 1;
    expect([await healthSignup(), await statusSignup()]).toEqual(["open", "open"]);

    await createUser({ email: `${uniq("cap-fill")}@example.com`, name: "Fill", password: PASSWORD });
    expect([await healthSignup(), await statusSignup()]).toEqual(["full", "full"]);

    // Tắt đăng ký được xét trước trần: không lộ chuyện đủ suất khi vốn không mở.
    env.SIGNUP_ENABLED = false;
    expect([await healthSignup(), await statusSignup()]).toEqual(["closed", "closed"]);
    const res = await outcome(await signUp(createAuth(), `${uniq("cap")}@example.com`, "203.0.113.80"));
    expect(res).toMatchObject({ status: 400, body: { code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" } });
  });
});

describe("env", () => {
  const { SIGNUP_ENABLED: _s, USER_DAILY_USD: _u, GLOBAL_DAILY_USD: _g, NODE_ENV: _n, ...base } = process.env;

  it("SIGNUP_ENABLED defaults to false; true requires GLOBAL_DAILY_USD and USER_DAILY_USD even without NODE_ENV", () => {
    expect(parseEnv(base).SIGNUP_ENABLED).toBe(false);
    expect(() => parseEnv({ ...base, SIGNUP_ENABLED: "true", GLOBAL_DAILY_USD: "10" })).toThrow(/USER_DAILY_USD/);
    expect(() => parseEnv({ ...base, SIGNUP_ENABLED: "true", USER_DAILY_USD: "1" })).toThrow(/GLOBAL_DAILY_USD/);
    const ok = parseEnv({ ...base, SIGNUP_ENABLED: "true", GLOBAL_DAILY_USD: "10", USER_DAILY_USD: "0" });
    expect(ok).toMatchObject({ SIGNUP_ENABLED: true, USER_DAILY_USD: 0, NODE_ENV: "development" });
  });

  it("SIGNUP_MAX_USERS is optional (blank = no limit) and must be a positive integer", () => {
    const { SIGNUP_MAX_USERS: _m, ...rest } = base;
    expect(parseEnv(rest).SIGNUP_MAX_USERS).toBeUndefined();
    expect(parseEnv({ ...rest, SIGNUP_MAX_USERS: "" }).SIGNUP_MAX_USERS).toBeUndefined();
    expect(parseEnv({ ...rest, SIGNUP_MAX_USERS: "20" }).SIGNUP_MAX_USERS).toBe(20);
    for (const bad of ["0", "-1", "1.5", "abc"]) {
      expect(() => parseEnv({ ...rest, SIGNUP_MAX_USERS: bad })).toThrow(/SIGNUP_MAX_USERS/);
    }
  });
});
