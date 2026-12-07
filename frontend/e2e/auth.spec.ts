import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, uniqueEmail } from "./helpers";

async function register(page: Page, email: string, fullName = "Test Customer") {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe("authentication", () => {
  test("a visitor can create an account and lands on their account page", async ({ page }) => {
    const email = uniqueEmail();

    await register(page, email, "Hafsa Customer");

    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { name: "Hello, Hafsa Customer" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });

  test("signing out ends the session and protects the account page", async ({ page }) => {
    await register(page, uniqueEmail());
    await expect(page).toHaveURL(/\/account$/);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/account");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("an existing customer can sign in again", async ({ page, context }) => {
    const email = uniqueEmail();
    await register(page, email);
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");
    await context.clearCookies();

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText(email)).toBeVisible();
  });

  test("a wrong password shows a clear error and stays on the sign-in page", async ({ page }) => {
    const email = uniqueEmail();
    await register(page, email);
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.goto("/login");

    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.locator("form").getByRole("alert")).toContainText("Email or password is incorrect");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("a weak password is rejected with a message next to the field", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill("12345678");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.locator("form").getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });

  test("registering an email that is already taken is refused", async ({ page, context }) => {
    const email = uniqueEmail();
    await register(page, email);
    await expect(page).toHaveURL(/\/account$/);
    await context.clearCookies();

    await register(page, email);

    await expect(page.locator("form").getByRole("alert")).toContainText("already exists");
    await expect(page).toHaveURL(/\/register$/);
  });

  test("five wrong passwords lock sign-in for a while, even for the right password", async ({ page, context }) => {
    const email = uniqueEmail();
    await register(page, email);
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await context.clearCookies();

    // Someone who is not signed in needs no CSRF token to try a password.
    for (let attempt = 0; attempt < 5; attempt++) {
      const tried = await page.request.post("/api/v1/auth/login/", { data: { email, password: "wrong-password" } });
      expect(tried.status()).toBe(400);
    }

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("Too many failed attempts");
    await expect(page).toHaveURL(/\/login/);
  });

  test("forgot password gives the same answer for any address and bad links are refused", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    // The footer has its own email box, so work inside the reset form.
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Send reset link" }) });
    await expect(async () => {
      await form.getByLabel("Email").fill("nobody-here@example.com");
      await page.getByRole("button", { name: "Send reset link" }).click();
      await expect(page.getByText("If an account exists")).toBeVisible({ timeout: 2000 });
    }).toPass();

    await page.goto("/reset-password?uid=abc&token=not-real");
    await expect(async () => {
      await page.getByLabel("New password").fill("Str0ng-Passw0rd!");
      await page.getByRole("button", { name: "Change password" }).click();
      await expect(page.getByRole("alert")).toContainText("invalid or has expired", { timeout: 2000 });
    }).toPass();
  });
});
