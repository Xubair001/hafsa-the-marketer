import { cacheLife, cacheTag } from "next/cache";

import { apiGet } from "@/lib/api-client";

import type { FilterFacets } from "../types";

/** The filter options (sizes, price range) for a category and search. Cached with the product lists. */
export async function getFacets(category?: string, search?: string): Promise<FilterFacets> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products", "categories");

  return apiGet<FilterFacets>("/products/facets/", { category, q: search });
}
