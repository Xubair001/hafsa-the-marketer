import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { adminPost, findProduct, orderIdFromNumber, placeGuestOrder, signInAsAdmin } from "./helpers";

const buyerEmail = () => `e2e+${randomUUID().slice(0, 8)}@example.com`;

test.describe("restock alerts", () => {
  test("a shopper can ask to be told when a sold-out size is back, and staff see the demand", async ({ page }) => {
    const email = buyerEmail();
    await page.goto("/products/np-900");
    // Wait for the page to hydrate before choosing a size.
    await expect(page.getByRole("button", { name: "S", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "L (sold out)", exact: true }).click();

    const form = page.getByRole("form", { name: "Notify me when size L is back" });
    await form.getByLabel("Your email").fill(email);
    await form.getByRole("button", { name: "Notify me" }).click();
    await expect(page.getByRole("status")).toContainText("We will email you when this size is back");

    await page.context().clearCookies();
    await signInAsAdmin(page, "/admin/restock");
    await expect(page.getByRole("heading", { name: "Restock demand" })).toBeVisible();
    await expect(page.getByRole("row", { name: /Sunset Frock/ }).first()).toBeVisible();
  });

  test("a size that is in stock needs no alert", async ({ page }) => {
    await page.goto("/products/np-900");
    await page.getByRole("button", { name: "S", exact: true }).click();

    await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
    await expect(page.getByRole("form", { name: /Notify me/ })).toHaveCount(0);
  });
});

test.describe("order tracking", () => {
  test("a wrong number or email gets a clear, vague answer", async ({ page }) => {
    await page.goto("/track-order");
    await expect(page.getByRole("heading", { name: "Track your order" })).toBeVisible();
    // The form only works once the page is interactive.
    await expect(page.getByRole("button", { name: "Track order" })).toBeEnabled();

    await page.getByLabel("Order number").fill("HM-999999");
    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByRole("button", { name: "Track order" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "We could not find an order" })).toBeVisible();
  });
});

test.describe("order life cycle", () => {
  test("a guest tracks an order through to delivery and exchanges a size", async ({ page, request }) => {
    test.setTimeout(120_000);
    // A piece with at least two sizes in stock, so there is a size to swap to.
    const product = await findProduct(
      request,
      (candidate) => candidate.variants.filter((variant) => variant.max_quantity >= 1).length >= 2,
    );
    const email = buyerEmail();
    const number = await placeGuestOrder(page, product.slug, email);

    // The guest comes back with only the number and email from the confirmation.
    await page.goto("/track-order");
    await expect(page.getByRole("button", { name: "Track order" })).toBeEnabled();
    await page.getByLabel("Order number").fill(number.toLowerCase());
    await page.getByLabel("Email").fill(email.toUpperCase());
    await page.getByRole("button", { name: "Track order" }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    const progress = page.getByRole("region", { name: "Order progress" });
    await expect(progress.getByText("Order placed")).toBeVisible();
    await expect(progress.getByText("Shipped (not yet)")).toBeVisible();
    // Nothing can be exchanged before delivery.
    await expect(page.getByRole("heading", { name: "Exchanges" })).toHaveCount(0);
    const orderUrl = page.url();

    // Staff move it along and add the courier details.
    await page.context().clearCookies();
    await signInAsAdmin(page);
    const orderId = orderIdFromNumber(number);
    for (const status of ["confirmed", "packed"]) {
      await adminPost(page, `/admin/orders/${orderId}/status/`, { status, note: "" });
    }
    await adminPost(page, `/admin/orders/${orderId}/tracking/`, { courier_name: "TCS", tracking_number: "TCS-4455" });
    await adminPost(page, `/admin/orders/${orderId}/status/`, { status: "shipped", note: "" });

    await page.context().clearCookies();
    await page.goto(orderUrl);
    await expect(page.getByRole("heading", { name: "Order shipped" })).toBeVisible();
    await expect(page.getByText("TCS-4455")).toBeVisible();
    await expect(page.getByRole("region", { name: "Order progress" }).getByText("Shipped", { exact: true })).toBeVisible();

    // Delivered: the exchange window opens.
    await signInAsAdmin(page);
    await adminPost(page, `/admin/orders/${orderId}/status/`, { status: "delivered", note: "" });
    await page.context().clearCookies();
    await page.goto(orderUrl);
    const exchanges = page.getByRole("region", { name: "Exchanges" });
    await expect(exchanges).toBeVisible();
    await expect(exchanges.getByText(/days after delivery/)).toBeVisible();
    await exchanges.getByRole("button", { name: "Request exchange" }).click();

    const form = exchanges.getByRole("form", { name: /^Exchange / });
    await form.getByLabel("New size").selectOption({ index: 1 });
    await form.getByLabel("Reason").selectOption("too_small");
    await form.getByLabel("Email you ordered with").fill("someone-else@example.com");
    await form.getByRole("button", { name: "Send request" }).click();
    // A different email does not prove ownership.
    await expect(form.getByRole("alert")).toContainText("could not confirm that order");

    await form.getByLabel("Email you ordered with").fill(email);
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(exchanges.getByText("Status: Requested")).toBeVisible();
    await expect(exchanges.getByText("Exchange in progress")).toBeVisible();

    // Staff approve it, then complete it once the piece is back.
    await signInAsAdmin(page, "/admin/exchanges?status=requested");
    const card = page.getByRole("listitem", { name: `Exchange for ${number}` });
    await expect(card).toBeVisible();
    await card.getByLabel("Note to the customer (optional)").fill("Please send it back");
    await card.getByRole("button", { name: "Approve" }).click();
    await expect(card).toHaveCount(0);
    await page.goto("/admin/exchanges?status=approved");
    const approved = page.getByRole("listitem", { name: `Exchange for ${number}` });
    await expect(approved.getByText("Our note: Please send it back")).toBeVisible();
    await approved.getByRole("button", { name: "Mark as completed" }).click();
    await expect(approved).toHaveCount(0);

    await page.context().clearCookies();
    await page.goto(orderUrl);
    await expect(page.getByRole("region", { name: "Exchanges" }).getByText("Status: Completed")).toBeVisible();
  });
});
