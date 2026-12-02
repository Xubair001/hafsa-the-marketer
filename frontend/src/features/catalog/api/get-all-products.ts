import { cacheLife, cacheTag } from "next/cache";

import { apiGet } from "@/lib/api-client";

import type { Paginated, ProductListItem } from "../types";

export type ProductEntry = { slug: string; updatedAt: string };

const PAGE_SIZE = 100; // the API's maximum

/** Every live product's address and last-change date, for the sitemap. Cached with the product pages. */
export async function getAllProductEntries(): Promise<ProductEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  const entries: ProductEntry[] = [];
  for (let page = 1; ; page += 1) {
    const response = await apiGet<Paginated<ProductListItem>>("/products/", { page, page_size: PAGE_SIZE });
    entries.push(...response.results.map((product) => ({ slug: product.slug, updatedAt: product.updated_at })));
    if (response.next === null) return entries;
  }
}
