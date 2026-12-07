import { expect, test, type Page } from "@playwright/test";

import {
  ADMIN,
  PASSWORD,
  findProduct,
  hasStockFor,
  orderIdFromNumber,
  placeOrder,
  registerCustomer,
  seedPublishedProduct,
  signInAsAdmin,
  uniqueEmail,
  uniqueProductCode,
} from "./helpers";

/** Products made here are live in the shop; remove them afterwards so they never crowd the demo pieces off a page. */
async function removeProducts(page: Page, ids: number[]) {
  const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "csrftoken")?.value;
  if (!csrf) return;
  for (const id of ids) await page.request.delete(`/api/v1/admin/products/${id}/`, { headers: { "X-CSRFToken": csrf } });
}

test.describe("the owner runs the business", () => {
  const made: number[] = [];
  const seed = async (page: Page, product: Parameters<typeof seedPublishedProduct>[1]) => {
    const created = await seedPublishedProduct(page, product);
    made.push(created.id);
    return created;
  };

  test.afterEach(async ({ page }) => {
    await removeProducts(page, made.splice(0));
  });

  test("a sale can be started and ended on one product, and the shop follows", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seed(page, { code: uniqueProductCode(), name: "Sale Piece", priceRupees: 10000, stock: 3 });

    await page.goto(`/admin/products/${product.id}`);
    await expect(async () => {
      await page.getByRole("textbox", { name: "Sale percent off" }).fill("20");
      await page.getByRole("button", { name: "Start sale" }).click();
      await expect(page.getByText(/Sale started/)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });

    await expect(async () => {
      await page.goto(`/products/${product.slug}`);
      await expect(page.getByText("Rs.8,000").first()).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByText("Rs.10,000").first()).toBeVisible(); // the crossed-out original

    await page.goto(`/admin/products/${product.id}`);
    await page.getByRole("button", { name: "End sale" }).click();
    await expect(page.getByText(/Sale ended/)).toBeVisible();
    await expect(async () => {
      await page.goto(`/products/${product.slug}`);
      await expect(page.getByText("Rs.8,000")).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });

  test("every price of a product can be raised by a percentage", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seed(page, { code: uniqueProductCode(), name: "Price Rise", priceRupees: 10000, stock: 2 });

    await page.goto(`/admin/products/${product.id}`);
    await expect(async () => {
      await page.getByRole("textbox", { name: "Price change percent" }).fill("10");
      await page.getByRole("button", { name: "Change prices" }).click();
      await expect(page.getByText(/Prices changed/)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });

    await expect(async () => {
      await page.goto(`/products/${product.slug}`);
      await expect(page.getByText("Rs.11,000").first()).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });

  test("a product can be duplicated as a draft and then deleted from the shop", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seed(page, { code: uniqueProductCode(), name: "Copy Me", priceRupees: 7000, stock: 1 });

    await page.goto(`/admin/products/${product.id}`);
    await expect(async () => {
      await page.getByRole("button", { name: "Duplicate as a draft" }).click();
      await expect(page).toHaveURL(new RegExp(`/admin/products/(?!${product.id}$)\\d+$`), { timeout: 3000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByRole("form", { name: "Product details" }).getByLabel("Visibility")).toHaveValue("draft");

    // Delete the original: it leaves the shop.
    await page.goto(`/admin/products/${product.id}`);
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page).toHaveURL(/\/admin\/products$/);
    await expect(async () => {
      const response = await page.request.get(`/api/v1/products/${product.slug}/`);
      expect(response.status()).toBe(404);
    }).toPass({ timeout: 15_000 });
  });

  test("several products can be put on sale together from the list", async ({ page }) => {
    await signInAsAdmin(page);
    const tag = uniqueProductCode();
    const first = await seed(page, { code: `${tag}-A`, name: "Bulk One", priceRupees: 5000, stock: 1 });
    await seed(page, { code: `${tag}-B`, name: "Bulk Two", priceRupees: 6000, stock: 1 });

    await page.goto(`/admin/products?q=${tag}`);
    await expect(async () => {
      await page.getByRole("checkbox", { name: "Select all products on this page" }).check();
      await expect(page.getByText("2 selected")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    await page.getByRole("textbox", { name: "Sale percent off" }).fill("10");
    await page.getByRole("button", { name: "Start sale" }).click();

    await expect(page.getByText("On sale")).toHaveCount(2);
    await expect(async () => {
      await page.goto(`/products/${first.slug}`);
      await expect(page.getByText("Rs.4,500").first()).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });

  test("an empty category can be deleted", async ({ page }) => {
    const name = `E2E Gone ${uniqueProductCode().slice(-6)}`;
    await signInAsAdmin(page);
    await page.goto("/admin/categories");
    await page.getByText("+ Add a category").click();
    const form = page.getByRole("form", { name: "Add a category" });
    await form.getByLabel("Name", { exact: true }).fill(name);
    await form.getByRole("button", { name: "Add category" }).click();
    await expect(form.getByRole("status")).toHaveText("Saved.");

    await page.locator("summary").filter({ hasText: name }).click();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("form", { name: `Edit ${name}` }).getByRole("button", { name: "Delete category" }).click();

    await expect(page.getByText(name)).toHaveCount(0);
  });

  test("delivery details can be corrected until the order ships", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    const number = await placeOrder(page, product.slug);
    await page.context().clearCookies();
    await signInAsAdmin(page, `/admin/orders/${orderIdFromNumber(number)}`);

    await page.getByRole("button", { name: "Edit delivery details" }).click();
    const form = page.getByRole("form", { name: "Edit delivery details" });
    await form.getByLabel("Address", { exact: true }).fill("99 Corrected Street");
    await form.getByRole("button", { name: "Save details" }).click();

    await expect(page.getByText("99 Corrected Street")).toBeVisible();
  });

  test("a packing slip lists what to pack and where it goes, without prices", async ({ page, request }) => {
    const product = await findProduct(request, hasStockFor(1));
    const number = await placeOrder(page, product.slug);
    await page.context().clearCookies();
    const orderId = orderIdFromNumber(number);
    await signInAsAdmin(page, `/admin/orders/${orderId}`);

    await page.getByRole("link", { name: "Packing slip" }).click();

    await expect(page).toHaveURL(new RegExp(`/admin/orders/${orderId}/packing-slip$`));
    const slip = page.getByRole("article", { name: `Packing slip ${number}` });
    await expect(slip.getByText("12 Garden Road")).toBeVisible();
    await expect(slip.getByText("Total pieces:")).toBeVisible();
    await expect(slip).not.toContainText("Rs.");
  });

  test("a size chart set by the owner appears on the product page", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seed(page, { code: uniqueProductCode(), name: "Chart Piece", priceRupees: 5000, stock: 2 });
    const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "csrftoken")?.value ?? "";
    const saved = await page.request.patch(`/api/v1/admin/products/${product.id}/`, {
      headers: { "X-CSRFToken": csrf },
      data: { size_chart: "Size,Bust (in)\nM,36\nL,38" },
    });
    expect(saved.ok()).toBeTruthy();

    await expect(async () => {
      await page.goto(`/products/${product.slug}`);
      await page.getByText("Size chart").click();
      await expect(page.getByRole("columnheader", { name: "Bust (in)" })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByRole("rowheader", { name: "L" })).toBeVisible();
  });
});

test.describe("admins and customers are separate", () => {
  test("a customer signing in lands on their account, not the admin area", async ({ page }) => {
    const email = await registerCustomer(page);
    await page.getByRole("button", { name: "Sign out" }).click();

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin$/);
  });

  test("staff signing in land on the admin dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password").fill(ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/admin$/);
  });

  test("a customer can save their name and phone number", async ({ page }) => {
    await registerCustomer(page, uniqueEmail(), "First Name");

    const form = page.getByRole("form", { name: "Your details" });
    await expect(async () => {
      await form.getByLabel("Full name").fill("Updated Name");
      await form.getByLabel("Mobile number").fill("+923001234567");
      await form.getByRole("button", { name: "Save details" }).click();
      await expect(page.getByRole("heading", { name: "Hello, Updated Name" })).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
  });
});
