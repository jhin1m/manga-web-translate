/**
 * Màn đăng nhập / đăng ký trên điện thoại (390×844, cảm ứng): không cuộn ngang, đủ lớn để chạm, bàn phím ảo không che
 * nút gửi; hết suất → thông báo thay cho form đăng ký. Trạng thái "đủ suất" giả ở tầng mạng (API e2e không đặt trần
 * để các spec khác đăng ký được; hành vi server có test API).
 */
import { expect, type Page, test } from "@playwright/test";

const FULL_VI = "Đã đủ suất dùng thử. Nếu đã có tài khoản, bạn vẫn đăng nhập bình thường.";

const expectNoHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

/** Mọi ô nhập và nút trên trang cao ≥ 44px. */
async function expectTouchTargets(page: Page) {
  const controls = page.locator("main.auth input, main.auth button");
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    expect(box?.height, await control.evaluate((el) => el.outerHTML)).toBeGreaterThanOrEqual(44);
  }
}

const mockSignupStatus = (page: Page, signup: "open" | "full") =>
  page.route("**/api/auth/signup-status", (route) => route.fulfill({ json: { signup } }));

test("sign-in and sign-up fit the phone screen with touch-sized controls", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);

  await page.getByRole("button", { name: "Đăng ký" }).tap();
  await expect(page.getByLabel("Tên")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);

  // Bàn phím ảo chiếm khoảng 360px dưới: gõ ở ô cuối thì nút gửi vẫn nằm trong phần còn thấy.
  await page.setViewportSize({ width: 390, height: 844 - 360 });
  await page.getByLabel("Mật khẩu").tap();
  await expect(page.locator('main.auth button[type="submit"]')).toBeInViewport({ ratio: 1 });
});

test("a full beta shows a notice instead of the sign-up form; signing in still works", async ({ page }) => {
  await mockSignupStatus(page, "full");
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng ký" }).tap();
  await expect(page.getByRole("status")).toHaveText(FULL_VI);
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);

  await page.getByRole("button", { name: "Đăng nhập" }).tap();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("losing the last slot while filling the form switches to the same notice", async ({ page }) => {
  await mockSignupStatus(page, "open");
  await page.route("**/api/auth/sign-up/email", (route) =>
    route.fulfill({ status: 400, json: { code: "SIGNUP_LIMIT_REACHED", message: "Sign up limit reached" } }),
  );
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng ký" }).tap();
  await page.getByLabel("Email").fill("late@example.com");
  await page.getByLabel("Mật khẩu").fill("signup-password-1");
  await page.locator('main.auth button[type="submit"]').tap();
  await expect(page.getByRole("status")).toHaveText(FULL_VI);
  await expectNoHorizontalScroll(page);
});

test.describe("English", () => {
  test.use({ locale: "en-US" });

  test("the full notice is translated and fits the screen", async ({ page }) => {
    await mockSignupStatus(page, "full");
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign up" }).tap();
    await expect(page.getByRole("status")).toHaveText(
      "The beta is full. If you already have an account, you can still sign in.",
    );
    await expectNoHorizontalScroll(page);
  });
});
