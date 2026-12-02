import { ApiRequestError, apiGet } from "@/lib/api-browser";
import { BASE_PATH, IS_PREVIEW } from "@/lib/config";

import type { Paginated, ProductListItem, ProductQuery } from "../types";

/** Loads one more page of products from the browser (used by infinite scrolling). Null = no such page. */
export async function fetchProductsPage(
  query: ProductQuery,
  page: number,
): Promise<Paginated<ProductListItem> | null> {
  if (IS_PREVIEW) return fetchPreviewPage(query, page);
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

/** The preview has no API: each batch was saved as a file when the preview was built (see scripts/preview). */
async function fetchPreviewPage(query: ProductQuery, page: number): Promise<Paginated<ProductListItem> | null> {
  const name = `${query.category ?? "all"}__${query.ordering ?? "default"}__${page}`;
  const response = await fetch(`${BASE_PATH}/preview-data/${name}.json`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not load more pieces.");
  return (await response.json()) as Paginated<ProductListItem>;
}
