import { expect, test } from "@playwright/test";

import { PASSWORD, findProduct, hasStockFor, uniqueEmail } from "./helpers";

test.describe("product page and shopping bag", () => {
  test("a shopper can pick a size, add to bag, and see it in their bag", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(3));

    await page.goto(`/products/${product.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: product.name })).toBeVisible();
    await expect(page.getByRole("group", { name: "Size" })).toBeVisible();

    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag.")).toBeVisible();
    await expect(page.getByLabel("1 items in bag")).toBeVisible();

    await page.getByRole("link", { name: "View bag" }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("link", { name: product.name }).first()).toBeVisible();
    await expect(page.getByText("Subtotal (1 item)")).toBeVisible();
  });

  test("quantity can be increased, decreased and the item removed", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(3));
    const roomy = product.variants.find((variant) => variant.max_quantity >= 3)!;
    await page.goto(`/products/${product.slug}`);
    // Choose a size with enough stock to raise the quantity (the default is just the first size in stock).
    const sizeLabel = roomy.size === "UNSTITCHED" ? "Unstitched" : roomy.size;
    await page.getByRole("button", { name: sizeLabel, exact: true }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag.")).toBeVisible();
    await page.goto("/cart");

    await page.getByRole("button", { name: "Increase quantity" }).click();
    await expect(page.getByText("Subtotal (2 items)")).toBeVisible();

    await page.getByRole("button", { name: "Decrease quantity" }).click();
    await expect(page.getByText("Subtotal (1 item)")).toBeVisible();

    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Your bag is empty.")).toBeVisible();
  });

  test("a sold-out size cannot be bought", async ({ page }) => {
    // NP-900 is the demo piece whose size L is always sold out (see the seed command).
    await page.goto("/products/np-900");
    await expect(page.getByRole("button", { name: "S", exact: true })).toBeEnabled();

    await page.getByRole("button", { name: "L (sold out)", exact: true }).click();

    await expect(page.getByRole("button", { name: "Sold out", exact: true })).toBeDisabled();
    await expect(page.getByRole("form", { name: "Notify me when size L is back" })).toBeVisible();
  });

  test("a bag filled as a guest follows the shopper after they create an account", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    await page.goto(`/products/${product.slug}`);
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag.")).toBeVisible();

    await page.goto("/register");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/cart");
    await expect(page.getByRole("link", { name: product.name }).first()).toBeVisible();
  });

  test("an unknown product shows the not-found page", async ({ page }) => {
    await page.goto("/products/this-does-not-exist");

    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("an empty bag invites the shopper to start shopping", async ({ page }) => {
    await page.goto("/cart");

    await expect(page.getByText("Your bag is empty.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Start shopping" })).toBeVisible();
  });
});
