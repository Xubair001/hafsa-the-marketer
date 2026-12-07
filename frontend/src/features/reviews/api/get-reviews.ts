import { cacheLife, cacheTag } from "next/cache";

import { ApiError, apiGet } from "@/lib/api-client";

import type { ReviewsPage } from "../types";

const EMPTY: ReviewsPage = { count: 0, next: null, results: [], summary: { average: null, count: 0, distribution: {} } };

/** The newest published reviews of a product with the star summary. Refreshed when a review is posted or hidden. */
export async function getReviews(slug: string): Promise<ReviewsPage> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`reviews:${slug}`);

  try {
    return await apiGet<ReviewsPage>(`/products/${encodeURIComponent(slug)}/reviews/`);
  } catch (error) {
    // Reviews are a bonus: a problem here must never take the product page down.
    if (error instanceof ApiError) return EMPTY;
    throw error;
  }
}
