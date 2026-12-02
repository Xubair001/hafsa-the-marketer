import { cacheLife, cacheTag } from "next/cache";

import { apiGet } from "@/lib/api-client";

import type { Paginated, ProductListItem, ProductQuery } from "../types";

/** A page of active products matching the filters. Cached per unique filter set. */
export async function getProducts(query: ProductQuery = {}): Promise<Paginated<ProductListItem>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  return apiGet<Paginated<ProductListItem>>("/products/", query);
}
