import { ApiRequestError, apiGet } from "@/lib/api-browser";

import type { Paginated, ProductListItem, ProductQuery } from "../types";

/** Loads one more page of products from the browser (used by infinite scrolling). Null = no such page. */
export async function fetchProductsPage(
  query: ProductQuery,
  page: number,
): Promise<Paginated<ProductListItem> | null> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, page })) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  try {
    return await apiGet<Paginated<ProductListItem>>(`/products/?${params.toString()}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null; // past the last page
    throw error;
  }
}
