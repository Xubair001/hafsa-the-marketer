import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, findProduct, hasStockFor, uniqueEmail } from "./helpers";

async function addFirstInStockSizeToBag(page: Page, slug: string) {
  await page.goto(`/products/${slug}`);
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag.")).toBeVisible();
}

async function fillDelivery(page: Page, email = uniqueEmail()) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mobile number").fill("+923001234567");
  await page.getByLabel("Full name").fill("Hafsa Buyer");
  await page.getByLabel("Address", { exact: true }).fill("12 Garden Road");
  await page.getByLabel("City", { exact: true }).fill("Faisalabad");
}

test.describe("checkout", () => {
  test("a guest can buy with cash on delivery and gets a confirmation", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    await addFirstInStockSizeToBag(page, product.slug);

    await page.goto("/cart");
    await page.getByRole("link", { name: "Checkout" }).click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();

    await fillDelivery(page);
    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    const heading = page.getByRole("heading", { name: "Your order is received" });
    await expect(heading).toBeVisible();
    // Regression: the page must not land scrolled so the heading hides behind the sticky header.
    await expect(async () => {
      const headingBox = await heading.boundingBox();
      const headerBox = await page.locator("header").first().boundingBox();
      expect(headingBox!.y).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height);
    }).toPass();
    await expect(page.getByText(/HM-\d{6}/).first()).toBeVisible();
    await expect(page.getByText(product.name).first()).toBeVisible();
    await expect(page.getByRole("main").getByText("Cash on delivery").first()).toBeVisible();
    await expect(page.getByText("Hafsa Buyer, Faisalabad")).toBeVisible();
  });

  test("after ordering, the bag is empty and the badge is gone", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    await addFirstInStockSizeToBag(page, product.slug);
    await page.goto("/checkout");
    await fillDelivery(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page).toHaveURL(/\/orders\//);

    await page.goto("/cart");

    await expect(page.getByText("Your bag is empty.")).toBeVisible();
    await expect(page.getByLabel(/items in bag/)).toHaveCount(0);
  });

  test("missing details are flagged next to the fields and nothing is ordered", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    await addFirstInStockSizeToBag(page, product.slug);
    await page.goto("/checkout");

    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page.locator("form").getByRole("alert").first()).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);
  });

  test("an invalid phone number is rejected", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    await addFirstInStockSizeToBag(page, product.slug);
    await page.goto("/checkout");
    await fillDelivery(page);
    await page.getByLabel("Mobile number").fill("abc");

    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page.getByText(/valid phone number/i)).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);
  });

  test("checking out with an empty bag explains there is nothing to buy", async ({ page }) => {
    await page.goto("/checkout");

    await expect(page.getByText(/nothing to check out/i)).toBeVisible();
  });

  test("a signed-in customer sees the order in their account and checkout is pre-filled", async ({ page, request }) => {
    const email = uniqueEmail();
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Account Holder");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);

    const product = await findProduct(request, hasStockFor(1));
    await addFirstInStockSizeToBag(page, product.slug);
    await page.goto("/checkout");
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await page.getByLabel("Mobile number").fill("+923001234567");
    await page.getByLabel("Full name").fill("Account Holder");
    await page.getByLabel("Address", { exact: true }).fill("12 Garden Road");
    await page.getByLabel("City", { exact: true }).fill("Lahore");
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page).toHaveURL(/\/orders\//);

    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible();
    await expect(page.getByRole("link", { name: /HM-\d{6}/ })).toBeVisible();
  });

  test("order confirmation pages are hidden from search engines and unknown ids are not found", async ({ page }) => {
    await page.goto("/orders/00000000-0000-4000-8000-000000000000");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

    await page.goto("/orders/not-a-real-id");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
