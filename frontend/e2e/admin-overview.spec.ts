import { expect, test } from "@playwright/test";

import { findProduct, hasStockFor, placeGuestOrder, signInAsAdmin, uniqueEmail } from "./helpers";

/** On a phone the menu hides behind a button; on a desktop it is always there. */
async function openMenuIfHidden(page: import("@playwright/test").Page) {
  const menuButton = page.getByRole("button", { name: "Open menu" });
  if (await menuButton.isVisible()) await menuButton.click();
}

test.describe("admin overview", () => {
  test("the dashboard shows the numbers, what needs attention, and a menu to every area", async ({ page }) => {
    await signInAsAdmin(page);

    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Last 30 days", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();

    await openMenuIfHidden(page);
    const menu = page.getByRole("navigation", { name: "Admin" });
    for (const name of ["Dashboard", "Orders", "Exchanges", "Customers", "Products", "Categories", "Inventory", "Restock", "Coupons", "Shipping", "Messages"]) {
      await expect(menu.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    await expect(menu.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  });

  test("every admin page opens without an error", async ({ page }) => {
    await signInAsAdmin(page);
    const pages = [
      ["/admin/orders", "Orders"],
      ["/admin/exchanges", "Exchanges"],
      ["/admin/customers", "Customers"],
      ["/admin/products", "Products"],
      ["/admin/categories", "Categories"],
      ["/admin/inventory", "Inventory"],
      ["/admin/restock", "Restock demand"],
      ["/admin/coupons", "Coupons"],
      ["/admin/shipping", "Shipping"],
      ["/admin/messages", "Messages"],
    ];
    for (const [path, heading] of pages) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading }), path).toBeVisible();
    }
  });

  test("the menu opens on a phone and takes you to a page", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "phone", "The slide-in menu only exists on phones.");
    await signInAsAdmin(page);

    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: /^Customers/ }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Admin menu" })).toHaveCount(0);
  });

  test("the top bar search finds an order", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    const email = uniqueEmail();
    const number = await placeGuestOrder(page, product.slug, email);
    await page.context().clearCookies();
    await signInAsAdmin(page);

    await page.getByRole("textbox", { name: "Quick find an order" }).fill(number);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/admin\/orders\?q=/);
    await expect(page.getByRole("link", { name: number })).toBeVisible();
  });
});

test.describe("customers", () => {
  test("a guest who ordered appears with their order count, and links to their orders", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    const email = uniqueEmail();
    const number = await placeGuestOrder(page, product.slug, email);
    await page.context().clearCookies();
    await signInAsAdmin(page, "/admin/customers");

    await page.getByRole("textbox", { name: "Search customers" }).fill(email);
    await page.keyboard.press("Enter");

    const row = page.getByRole("row", { name: new RegExp(email.replace("+", "\\+")) });
    await expect(row).toBeVisible();
    await expect(row.getByText("Guest")).toBeVisible();
    await row.getByRole("link").first().click();
    await expect(page.getByRole("link", { name: number })).toBeVisible();
  });
});

test.describe("inventory", () => {
  test("sold-out sizes can be listed and stock can be added in place", async ({ page }) => {
    await signInAsAdmin(page, "/admin/inventory?state=out");
    await expect(page.getByRole("heading", { level: 1, name: "Inventory" })).toBeVisible();
    // NP-900 size L is the permanently sold-out demo size.
    const row = page.getByRole("row", { name: /Sunset Frock/ }).first();
    await expect(row).toBeVisible();
    await expect(row.getByText("Sold out")).toBeVisible();

    // Quick-add on a size that is in stock, so the sold-out demo size stays sold out.
    await page.goto("/admin/inventory?q=NP-900");
    const candidate = page.getByRole("row", { name: /Sunset Frock/ }).filter({ hasNot: page.getByText("Sold out") }).first();
    // The list re-sorts after a change, so find the same size again by its SKU.
    const sku = (await candidate.getByText(/NP-900 · /).innerText()).split("·")[1].trim();
    const inStock = page.getByRole("row", { name: new RegExp(sku) });
    const before = Number((await inStock.getByRole("cell").nth(2).innerText()).trim());
    await inStock.getByRole("spinbutton").fill("3");
    await inStock.getByRole("button", { name: "Add" }).click();

    await expect(inStock.getByRole("cell").nth(2)).toHaveText(String(before + 3));
  });
});
