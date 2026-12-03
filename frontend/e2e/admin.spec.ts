import { expect, test } from "@playwright/test";

import {
  NOT_A_PHOTO,
  PASSWORD,
  PHOTO_1,
  PHOTO_2,
  placeGuestOrder,
  seedPublishedProduct,
  signInAsAdmin,
  uniqueEmail,
  uniqueProductCode,
} from "./helpers";

test.describe("admin access", () => {
  test("a visitor is sent to sign in and returned to the admin afterwards", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin|\/login\?next=\/admin/);

    await signInAsAdmin(page);

    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Sales today")).toBeVisible();
  });

  test("an ordinary customer cannot enter the admin area", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/admin/orders");

    await expect(page).toHaveURL(/\/account$/);
  });

  test("sign-in refuses to send people to another website", async ({ page, context }) => {
    const email = uniqueEmail();
    await page.goto("/register");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await context.clearCookies();

    // A phishing link tries to bounce the person to another site right after they sign in.
    await page.goto("/login?next=https://evil.example/phish");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/localhost:\d+\/account$/);
  });
});

test.describe("managing products", () => {
  test("a new product can be created, filled in, published and bought in the shop", async ({ page }) => {
    const code = uniqueProductCode();
    const name = `Rose Frock ${code.slice(-4)}`;
    await signInAsAdmin(page);

    // 1. Details: starts as a draft
    await page.goto("/admin/products/new");
    await page.getByLabel("Product code").fill(code);
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Category").selectOption({ label: "Pret > Frocks" });
    await page.getByLabel("Description", { exact: true }).fill("Hand-finished with delicate embroidery.");
    await page.getByRole("button", { name: "Create product" }).click();
    await expect(page).toHaveURL(/\/admin\/products\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

    // 2. Cannot be published yet: no size and no photo
    await page.getByLabel("Visibility").selectOption("active");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Before publishing" })).toContainText(
      "at least one size with a price and at least one photo",
    );

    // 3. Add a size with a price and opening stock
    const addSize = page.getByRole("form", { name: "Add a size" });
    await addSize.getByLabel("Size").selectOption("M");
    await addSize.getByLabel("Selling price (Rs.)").fill("14500");
    await addSize.getByLabel("Opening stock").fill("4");
    await addSize.getByRole("button", { name: "Add size" }).click();
    const sizeM = page.getByRole("listitem", { name: "Size M" });
    await expect(sizeM).toContainText("4 available");

    // 4. Upload a photo
    await page.getByLabel("Add photos").setInputFiles(PHOTO_1);
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByRole("list", { name: "Product photos" }).getByRole("listitem")).toHaveCount(1);
    await expect(page.getByText("Cover", { exact: true })).toBeVisible();

    // 5. Publish
    await page.getByLabel("Visibility").selectOption("active");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." }).first()).toBeVisible();

    // 6. A customer can now see and buy it
    await page.goto(`/products/${code.toLowerCase()}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByText("Rs.14,500").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
  });

  test("a bad photo is refused with a clear message and nothing is saved", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Photo Test", priceRupees: 9000, stock: 2 });

    await page.goto(`/admin/products/${product.id}`);
    await page.getByLabel("Add photos").setInputFiles(NOT_A_PHOTO);
    await page.getByRole("button", { name: "Upload" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "not a valid image" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Product photos" }).getByRole("listitem")).toHaveCount(1);
  });

  test("a price change in the admin shows in the shop within seconds", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Price Test", priceRupees: 10000, stock: 3 });
    await page.goto(`/products/${product.slug}`);
    await expect(page.getByText("Rs.10,000").first()).toBeVisible();

    await page.goto(`/admin/products/${product.id}`);
    const sizeM = page.getByRole("listitem", { name: "Size M" });
    await sizeM.getByLabel("Selling price (Rs.)").fill("12000");
    await sizeM.getByLabel("Original price (optional)").fill("15000");
    await sizeM.getByRole("button", { name: "Save price" }).click();
    await expect(sizeM.getByRole("status")).toHaveText("Saved.");

    await expect(async () => {
      await page.goto(`/products/${product.slug}`);
      await expect(page.getByText("Rs.12,000").first()).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByText("Rs.15,000").first()).toBeVisible(); // the crossed-out original price
  });

  test("an original price at or below the selling price is refused", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Sale Test", priceRupees: 10000, stock: 3 });

    await page.goto(`/admin/products/${product.id}`);
    const sizeM = page.getByRole("listitem", { name: "Size M" });
    await sizeM.getByLabel("Original price (optional)").fill("8000");
    await sizeM.getByRole("button", { name: "Save price" }).click();

    await expect(sizeM.getByRole("alert")).toContainText("must be higher than the selling price");
  });

  test("stock can be added and removed, and impossible removals are refused", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Stock Test", priceRupees: 9000, stock: 4 });
    await page.goto(`/admin/products/${product.id}`);
    const sizeM = page.getByRole("listitem", { name: "Size M" });
    const stock = sizeM.getByRole("form", { name: "Stock for M" });

    await stock.getByLabel("Units").fill("3");
    await stock.getByRole("button", { name: "Add stock" }).click();
    await expect(sizeM).toContainText("7 available");

    await stock.getByLabel("Units").fill("2");
    await stock.getByRole("button", { name: "Remove (damaged)" }).click();
    await expect(sizeM).toContainText("5 available");

    await stock.getByLabel("Units").fill("99");
    await stock.getByRole("button", { name: "Remove (damaged)" }).click();
    await expect(sizeM.getByRole("alert")).toContainText("Not enough");
    await expect(sizeM).toContainText("5 available");
  });

  test("photos can be reordered so the cover changes, and removed", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, {
      code: uniqueProductCode(),
      name: "Gallery Test",
      priceRupees: 9000,
      stock: 2,
      photos: [PHOTO_1, PHOTO_2],
    });
    await page.goto(`/admin/products/${product.id}`);
    const photos = page.getByRole("list", { name: "Product photos" }).getByRole("listitem");
    await expect(photos.first().getByRole("img")).toHaveAttribute("alt", "Photo 1");

    await page.getByRole("button", { name: "Move photo 2 earlier" }).click();

    await expect(photos.first().getByRole("img")).toHaveAttribute("alt", "Photo 2");

    await page.getByRole("button", { name: "Remove photo 1" }).click();
    await expect(photos).toHaveCount(1);
  });

  test("the product list can be searched and filtered by status", async ({ page }) => {
    await signInAsAdmin(page);
    const code = uniqueProductCode();
    await seedPublishedProduct(page, { code, name: "Findable Frock", priceRupees: 9000, stock: 2 });

    await page.goto(`/admin/products?q=${code}`);
    await expect(page.getByRole("link", { name: /Findable Frock/ })).toBeVisible();

    await page.goto(`/admin/products?status=draft&q=${code}`);
    await expect(page.getByText("No products match.")).toBeVisible();
  });
});

test.describe("managing categories", () => {
  test("a new category appears in the shop right away", async ({ page }) => {
    const name = `E2E Cat ${uniqueProductCode().slice(-6)}`;
    await signInAsAdmin(page);
    await page.goto("/admin/categories");

    await page.getByText("+ Add a category").click();
    const form = page.getByRole("form", { name: "Add a category" });
    await form.getByLabel("Name", { exact: true }).fill(name);
    await form.getByRole("button", { name: "Add category" }).click();
    await expect(form.getByRole("status")).toHaveText("Saved.");

    const slug = name.toLowerCase().replace(/\s+/g, "-");
    await expect(async () => {
      await page.goto(`/collections/${slug}`);
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });
});

test.describe("managing orders", () => {
  test("an order can be taken from pending to delivered, with a timeline and payment marked paid", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Order Flow", priceRupees: 9000, stock: 5 });
    await page.context().clearCookies();
    const number = await placeGuestOrder(page, product.slug);
    await page.context().clearCookies();
    await signInAsAdmin(page, "/admin/orders");

    await page.getByLabel("Search orders").fill(number);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: number }).click();
    await expect(page.getByRole("heading", { level: 1, name: `Order ${number}` })).toBeVisible();
    await expect(page.getByText("+923001234567")).toBeVisible(); // staff see contact details

    // Each click moves the order on; the next allowed action then appears.
    const steps: [string, string][] = [
      ["confirmed", "packed"],
      ["packed", "shipped"],
      ["shipped", "delivered"],
      ["delivered", "returned"],
    ];
    for (const [step, next] of steps) {
      // A click made before the page is interactive does nothing, so retry until the next step shows.
      // The step's own button disappears once it worked, so a retry can never advance twice.
      await expect(async () => {
        await page.getByRole("button", { name: `Mark as ${step}`, exact: true }).click({ timeout: 2_000 });
        await expect(page.getByRole("button", { name: `Mark as ${next}`, exact: true })).toBeVisible({ timeout: 3_000 });
      }).toPass({ timeout: 20_000 });
    }
    const timeline = page.getByRole("region", { name: "Timeline" });
    await expect(timeline).toContainText(/delivered/i);
    await expect(timeline).toContainText(/confirmed/i);
    // Cash was collected on delivery, so the payment is now marked paid.
    await expect(page.getByText("paid", { exact: true })).toBeVisible();
  });

  test("cancelling asks for confirmation and puts the stock back", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Cancel Flow", priceRupees: 9000, stock: 5 });
    await page.context().clearCookies();
    const number = await placeGuestOrder(page, product.slug);
    await page.context().clearCookies();
    await signInAsAdmin(page, "/admin/orders");
    await page.getByLabel("Search orders").fill(number);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: number }).click();

    // A click before the page is interactive does nothing, so retry until the question appears.
    await expect(async () => {
      await page.getByRole("button", { name: "Cancel order" }).click({ timeout: 2_000 });
      await expect(page.getByRole("alertdialog")).toContainText("go back on the shelf", { timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
    await page.getByRole("button", { name: "Keep order" }).click();
    await expect(page.getByRole("button", { name: "Mark as confirmed" })).toBeVisible(); // nothing changed

    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("button", { name: "Yes, continue" }).click();
    await expect(page.getByText("This order is cancelled; no further changes are possible.")).toBeVisible();

    await page.goto(`/admin/products/${product.id}`);
    await expect(page.getByRole("listitem", { name: "Size M" })).toContainText("5 available"); // 5 - 1 sold + 1 returned
  });

  test("a note can be added to an order's timeline", async ({ page }) => {
    await signInAsAdmin(page);
    const product = await seedPublishedProduct(page, { code: uniqueProductCode(), name: "Note Flow", priceRupees: 9000, stock: 5 });
    await page.context().clearCookies();
    const number = await placeGuestOrder(page, product.slug);
    await page.context().clearCookies();
    await signInAsAdmin(page, "/admin/orders");
    await page.getByLabel("Search orders").fill(number);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: number }).click();

    // Saving before the page is interactive does nothing, so retry until the note shows on the timeline.
    await expect(async () => {
      await page.getByLabel("Add a note to the timeline").fill("Customer wants evening delivery");
      await page.getByRole("button", { name: "Save note" }).click({ timeout: 2_000 });
      await expect(page.getByRole("region", { name: "Timeline" })).toContainText("Customer wants evening delivery", { timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
  });
});
