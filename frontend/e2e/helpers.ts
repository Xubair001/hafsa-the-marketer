import type { APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

export const PASSWORD = "Str0ng-Passw0rd!";

/** A unique throwaway email so tests never collide with each other or with old runs. */
export function uniqueEmail(): string {
  return `e2e+${randomUUID().slice(0, 8)}@example.com`;
}

type ApiVariant = { size: string; stock_status: string; max_quantity: number };
type ApiProduct = { slug: string; name: string; code: string; variants: ApiVariant[] };

/** Finds a seeded product matching a rule, using the public API through the site. */
export async function findProduct(
  request: APIRequestContext,
  matches: (product: ApiProduct) => boolean,
): Promise<ApiProduct> {
  const list = await (await request.get("/api/v1/products/?page_size=100")).json();
  for (const { slug } of list.results as { slug: string }[]) {
    const product = (await (await request.get(`/api/v1/products/${slug}/`)).json()) as ApiProduct;
    if (matches(product)) return product;
  }
  throw new Error("No seeded product matches. Run: python manage.py seed_demo_catalog");
}

export const hasStockFor = (units: number) => (product: ApiProduct) =>
  product.variants.some((variant) => variant.max_quantity >= units);

export const hasSoldOutSize = (product: ApiProduct) =>
  product.variants.some((variant) => variant.stock_status === "out_of_stock") &&
  product.variants.some((variant) => variant.stock_status !== "out_of_stock");
