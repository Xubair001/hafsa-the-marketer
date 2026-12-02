import type { APIRequestContext } from "@playwright/test";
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
