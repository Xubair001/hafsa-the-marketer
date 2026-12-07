import { apiGet, apiPost } from "@/lib/api-browser";

import type { Review, ReviewFormState } from "../types";

export async function getReviewFormState(slug: string): Promise<ReviewFormState> {
  const data = await apiGet<{ state: ReviewFormState }>(`/products/${encodeURIComponent(slug)}/reviews/me/`);
  return data.state;
}

export type ReviewInput = { rating: number; title: string; body: string; website: string };

export async function postReview(slug: string, input: ReviewInput): Promise<Review> {
  return apiPost<Review>(`/products/${encodeURIComponent(slug)}/reviews/`, input);
}
