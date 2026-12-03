import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

export const PASSWORD = "Str0ng-Passw0rd!";

/** A unique throwaway email so tests never collide with each other or with old runs. */
export function uniqueEmail(): string {
  return `e2e+${randomUUID().slice(0, 8)}@example.com`;
}

type ApiVariant = { size: string; stock_status: string; max_quantity: number };
type ApiProduct = { slug: string; name: string; code: string; variants: ApiVariant[] };

/** The demo piece reserved for the sold-out test. Other tests must never buy it. */
const RESERVED_DEMO_SLUG = "np-900";

/**
 * Picks a random seeded product matching a rule, using the public API through the site.
 * Products are tried in random order so repeated test orders spread across the catalog
 * instead of draining one product, and the search stops at the first match.
 */
export async function findProduct(
  request: APIRequestContext,
  matches: (product: ApiProduct) => boolean,
): Promise<ApiProduct> {
  const list = await (await request.get("/api/v1/products/?page_size=100")).json();
  const slugs = (list.results as { slug: string }[])
    .map(({ slug }) => slug)
    .filter((slug) => slug !== RESERVED_DEMO_SLUG)
    .sort(() => Math.random() - 0.5);

  for (const slug of slugs) {
    const product = (await (await request.get(`/api/v1/products/${slug}/`)).json()) as ApiProduct;
    if (matches(product)) return product;
  }
  throw new Error("No seeded product matches. Run: python manage.py seed_demo_catalog --restock");
}

export const hasStockFor = (units: number) => (product: ApiProduct) =>
  product.variants.some((variant) => variant.max_quantity >= units);

// ---- Admin helpers -----------------------------------------------------------------------


/** Local development staff login, created by `manage.py ensure_dev_staff` in global setup. */
export const ADMIN = { email: "e2e-admin@hafsa.local", password: "E2e-Admin-Passw0rd!" };

export const PHOTO_1 = path.join(__dirname, "fixtures/photo-1.jpg");
export const PHOTO_2 = path.join(__dirname, "fixtures/photo-2.jpg");
export const NOT_A_PHOTO = path.join(__dirname, "fixtures/not-an-image.txt");

/** Products made by tests have codes starting E2E- so global setup can remove them. */
export const uniqueProductCode = () => `E2E-${randomUUID().slice(0, 8)}`;

export async function signInAsAdmin(page: Page, next = "/admin") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL((url) => url.pathname + url.search === next);
}

type SeedProduct = { code: string; name: string; priceRupees: number; stock: number; photos?: string[]; sizeCode?: string };

/** Creates a published product quickly through the admin API (the UI path has its own test). */
export async function seedPublishedProduct(page: Page, product: SeedProduct) {
  const cookies = await page.context().cookies();
  const csrf = cookies.find((cookie) => cookie.name === "csrftoken")?.value;
  if (!csrf) throw new Error("Sign in as admin before seeding products.");
  const headers = { "X-CSRFToken": csrf };
  const api = page.request;

  const categories = await (await api.get("/api/v1/admin/categories/")).json();
  const category = categories.find((item: { slug: string }) => item.slug === "frocks");
  const created = await (
    await api.post("/api/v1/admin/products/", {
      headers,
      data: { code: product.code, name: product.name, category: category.id },
    })
  ).json();
  const withSize = await (
    await api.post(`/api/v1/admin/products/${created.id}/variants/`, {
      headers,
      data: { sku: `${product.code}-M`, size: "M", price_minor: product.priceRupees * 100 },
    })
  ).json();
  const variantId = withSize.variants[0].id;
  if (product.stock > 0) {
    await api.post(`/api/v1/admin/variants/${variantId}/stock/`, { headers, data: { action: "add", quantity: product.stock } });
  }
  for (const [index, photo] of (product.photos ?? [PHOTO_1]).entries()) {
    await api.post(`/api/v1/admin/products/${created.id}/images/`, {
      headers,
      multipart: { image: { name: `p${index}.jpg`, mimeType: "image/jpeg", buffer: readFileSync(photo) }, alt_text: `Photo ${index + 1}` },
    });
  }
  const published = await api.patch(`/api/v1/admin/products/${created.id}/`, { headers, data: { status: "active" } });
  expect(published.ok()).toBeTruthy();
  return { id: created.id as number, slug: created.slug as string, variantId: variantId as number };
}

/** Creates a customer account (and signs them in). Only customers with an account can use the bag. */
export async function registerCustomer(page: Page, email = uniqueEmail(), fullName = "Test Customer") {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  return email;
}

/** Buys one piece as a fresh customer and returns the order number (for example "HM-000123"). */
export async function placeOrder(page: Page, productSlug: string, email = uniqueEmail()): Promise<string> {
  await registerCustomer(page, email);
  await page.goto(`/products/${productSlug}`);
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag.")).toBeVisible();
  await page.goto("/checkout");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mobile number").fill("+923001234567");
  await page.getByLabel("Full name").fill("Admin Test Buyer");
  await page.getByLabel("Address", { exact: true }).fill("12 Garden Road");
  await page.getByLabel("City", { exact: true }).fill("Faisalabad");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page).toHaveURL(/\/orders\//);
  // The confirmation streams in after the address changes: wait for it before reading the number.
  await expect(page.getByRole("heading", { name: "Your order is received" })).toBeVisible();
  const number = (await page.getByRole("main").innerText()).match(/HM-\d{6}/)?.[0];
  if (!number) throw new Error("Could not read the order number from the confirmation page.");
  return number;
}

/** Calls a staff API endpoint as the signed-in admin (the admin screens have their own tests). */
export async function adminPost(page: Page, path: string, data: Record<string, unknown>) {
  const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "csrftoken")?.value;
  if (!csrf) throw new Error("Sign in as admin first.");
  const response = await page.request.post(`/api/v1${path}`, { data, headers: { "X-CSRFToken": csrf } });
  expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
  return response.json();
}

/** The numeric id staff URLs use, from a number like "HM-000123". */
export const orderIdFromNumber = (number: string) => Number(number.replace("HM-", ""));
