import { cacheLife, cacheTag } from "next/cache";

import { ApiError, apiGet } from "@/lib/api-client";

import type { ProductDetail } from "../types";

/** One product by slug, or null if it does not exist. Short-lived so stock status stays fresh. */
export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("seconds");
  cacheTag("products", `product:${slug}`);

  try {
    return await apiGet<ProductDetail>(`/products/${encodeURIComponent(slug)}/`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
