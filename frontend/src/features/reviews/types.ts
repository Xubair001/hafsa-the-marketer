export type Review = { id: number; author_name: string; rating: number; title: string; body: string; created_at: string };

export type RatingSummary = { average: number | null; count: number; distribution: Record<string, number> };

export type ReviewsPage = { count: number; next: string | null; results: Review[]; summary: RatingSummary };

export type ReviewFormState = "signed_out" | "not_purchased" | "can_review" | "reviewed";
