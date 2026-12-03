import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { findProduct, hasStockFor, registerCustomer, signInAsAdmin } from "./helpers";

const uniqueCouponCode = () => `E2E-${randomUUID().slice(0, 6).toUpperCase()}`;

async function createCoupon(page: Page, code: string, values: { kind?: "percent" | "fixed"; value: string; minimum?: string; limit?: string }) {
  await signInAsAdmin(page, "/admin/coupons");
  await page.getByText("+ Add a coupon").click();
  const form = page.getByRole("form", { name: "Add a coupon" });
  await form.getByLabel("Code").fill(code);
  if (values.kind) await form.getByLabel("Type").selectOption(values.kind);
  await form.getByLabel(values.kind === "fixed" ? "Rupees off" : "Percent off", { exact: true }).fill(values.value);
  if (values.minimum) await form.getByLabel("Minimum spend (Rs.)").fill(values.minimum);
  if (values.limit) await form.getByLabel("Total uses allowed").fill(values.limit);
  await form.getByRole("button", { name: "Add coupon" }).click();
  await expect(form.getByText("Saved.")).toBeVisible();
}

async function putFirstSizeInBag(page: Page, slug: string) {
  await registerCustomer(page);
  await page.goto(`/products/${slug}`);
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag.")).toBeVisible();
}

async function signOut(page: Page) {
  await page.context().clearCookies();
}

test.describe("coupons", () => {
  test("a coupon made in the admin area discounts the bag, the order and the invoice", async ({ page, request }) => {
    const code = uniqueCouponCode();
    await createCoupon(page, code, { value: "10" });
    await expect(page.getByText(code).first()).toBeVisible();
    await signOut(page);

    const product = await findProduct(request, hasStockFor(1));
    await putFirstSizeInBag(page, product.slug);
    await page.goto("/cart");
    const subtotal = await page.getByText(/^Subtotal/).locator("xpath=following-sibling::dd").innerText();

    await page.getByRole("textbox", { name: "Discount code" }).fill(code.toLowerCase());
    await page.getByRole("button", { name: "Apply" }).click();

    await expect(page.getByText(`Discount (${code})`)).toBeVisible();
    await expect(page.getByText("applied")).toBeVisible();
    expect(subtotal).toMatch(/Rs\./);

    await page.getByRole("link", { name: "Checkout" }).click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByRole("complementary").getByText(`Discount (${code})`)).toBeVisible();
    await page.getByLabel("Email").fill(`coupon-${randomUUID().slice(0, 8)}@example.com`);
    await page.getByLabel("Mobile number").fill("+923001234567");
    await page.getByLabel("Full name").fill("Coupon Buyer");
    await page.getByLabel("Address", { exact: true }).fill("12 Garden Road");
    await page.getByLabel("City", { exact: true }).fill("Faisalabad");
    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page.getByRole("heading", { name: "Your order is received" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Items" }).getByText(`Discount (${code})`)).toBeVisible();

    await page.getByRole("link", { name: "View invoice" }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}\/invoice$/);
    const invoice = page.getByRole("article", { name: /Invoice HM-\d{6}/ });
    await expect(invoice).toBeVisible();
    await expect(invoice.getByText("Coupon Buyer")).toBeVisible();
    await expect(invoice.getByText(`Discount (${code})`)).toBeVisible();
    await expect(invoice.getByText("12 Garden Road")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
    // The invoice never shows contact details that were not meant for the page.
    await expect(invoice.getByText("coupon-")).toHaveCount(0);
  });

  test("a wrong code is refused with a clear message and can be tried again", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    await putFirstSizeInBag(page, product.slug);
    await page.goto("/cart");

    await page.getByRole("textbox", { name: "Discount code" }).fill("DOESNOTEXIST");
    await page.getByRole("button", { name: "Apply" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "That code is not valid." })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Discount code" })).toBeVisible();
  });

  test("a code below its minimum spend explains what is needed, and an applied code can be removed", async ({ page, request }) => {
    const code = uniqueCouponCode();
    await createCoupon(page, code, { kind: "fixed", value: "500", minimum: "9999999" });
    await signOut(page);
    const product = await findProduct(request, hasStockFor(1));
    await putFirstSizeInBag(page, product.slug);
    await page.goto("/cart");

    await page.getByRole("textbox", { name: "Discount code" }).fill(code);
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /Spend at least/ })).toBeVisible();

    // A code that works can be removed again.
    const working = uniqueCouponCode();
    await createCoupon(page, working, { value: "5" });
    await signOut(page);
    await putFirstSizeInBag(page, product.slug);
    await page.goto("/cart");
    await page.getByRole("textbox", { name: "Discount code" }).fill(working);
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText(`Discount (${working})`)).toBeVisible();

    await page.getByRole("button", { name: "Remove discount code" }).click();
    await expect(page.getByRole("textbox", { name: "Discount code" })).toBeVisible();
    await expect(page.getByText(`Discount (${working})`)).toHaveCount(0);
  });
});

test.describe("shipping prices", () => {
  test("staff can add and remove a delivery price", async ({ page }) => {
    await signInAsAdmin(page, "/admin/shipping");
    await expect(page.getByRole("heading", { level: 1, name: "Shipping" })).toBeVisible();

    await page.getByText("+ Add a delivery price").click();
    const form = page.getByRole("form", { name: "Add a delivery price" });
    await form.getByLabel("Name").fill("E2E test country");
    await form.getByLabel("Country code").fill("zz");
    await form.getByLabel("Delivery fee (Rs.)").fill("3500");
    await form.getByRole("button", { name: "Add delivery price" }).click();
    await expect(form.getByText("Saved.")).toBeVisible();
    await expect(page.getByText("E2E test country")).toBeVisible();

    await page.getByText("E2E test country").click();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("E2E test country")).toHaveCount(0);
  });
});
