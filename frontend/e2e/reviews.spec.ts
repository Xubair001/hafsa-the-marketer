import { expect, test, type Page } from "@playwright/test";

import {
  PASSWORD,
  adminPost,
  orderIdFromNumber,
  placeOrder,
  seedPublishedProduct,
  signInAsAdmin,
  uniqueEmail,
  uniqueProductCode,
} from "./helpers";

test.describe("customer reviews", () => {
  const made: number[] = [];

  test.afterEach(async ({ page }) => {
    // Products made here are live in the shop: remove them so they never crowd the demo pieces.
    const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "csrftoken")?.value;
    if (!csrf) return;
    for (const id of made.splice(0)) await page.request.delete(`/api/v1/admin/products/${id}/`, { headers: { "X-CSRFToken": csrf } });
  });

  async function signInAsCustomer(page: Page, email: string, next: string) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL((url) => url.pathname === next);
  }

  test("only a customer whose order arrived can review, and the owner can hide it", async ({ page }) => {
    test.setTimeout(120_000);
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Review Piece", priceRupees: 4000, stock: 3 });
    made.push(product.id);
    const productUrl = `/products/${product.slug}`;

    // Before buying: a signed-in customer is told why there is no form.
    await page.context().clearCookies();
    const email = uniqueEmail();
    const number = await placeOrder(page, product.slug, email);
    await page.goto(productUrl);
    await expect(page.getByText("Reviews come from customers whose order has been delivered.")).toBeVisible();
    await expect(page.getByRole("form", { name: "Write a review" })).toHaveCount(0);

    // The order is delivered.
    await page.context().clearCookies();
    await signInAsAdmin(page);
    const orderId = orderIdFromNumber(number);
    for (const status of ["confirmed", "packed"]) await adminPost(page, `/admin/orders/${orderId}/status/`, { status, note: "" });
    await adminPost(page, `/admin/orders/${orderId}/tracking/`, { courier_name: "TCS", tracking_number: "TCS-1" });
    for (const status of ["shipped", "delivered"]) await adminPost(page, `/admin/orders/${orderId}/status/`, { status, note: "" });

    // Now the customer can write one.
    await page.context().clearCookies();
    await signInAsCustomer(page, email, productUrl);
    const form = page.getByRole("form", { name: "Write a review" });
    await expect(form).toBeVisible();
    await expect(async () => {
      await form.getByRole("radio", { name: "4 stars" }).check({ force: true });
      await form.getByLabel("Your review").fill("Beautiful fabric and a lovely fit.");
      await form.getByRole("button", { name: "Post review" }).click();
      await expect(page.getByText("Thank you! Your review is now on the page.")).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20_000 });

    await expect(async () => {
      await page.goto(productUrl);
      await expect(page.getByText("Beautiful fabric and a lovely fit.")).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByText("Verified buyer", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("img", { name: "4 out of 5 stars" }).first()).toBeVisible();

    // The owner hides it and the shop follows.
    await page.context().clearCookies();
    await signInAsAdmin(page, "/admin/reviews");
    const item = page.getByRole("listitem", { name: /Review of Review Piece/ });
    await item.getByRole("button", { name: "Hide from shop" }).click();
    await expect(item.getByRole("button", { name: "Show in shop" })).toBeVisible();
    await expect(async () => {
      await page.goto(productUrl);
      await expect(page.getByText("No reviews yet.")).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
  });
});
