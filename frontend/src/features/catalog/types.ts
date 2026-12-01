export type CategorySummary = {
  id: number;
  name: string;
  slug: string;
};

export type CategoryNode = CategorySummary & {
  image: string | null;
  children: CategoryNode[];
};

export type ProductListItem = {
  public_id: string;
  code: string;
  name: string;
  slug: string;
  category: CategorySummary;
  is_featured: boolean;
  cover_image: string | null;
  hover_image: string | null;
  starting_price_minor: number | null;
  compare_at_price_minor: number | null;
  sizes: string[];
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type ProductQuery = {
  category?: string;
  size?: string;
  min_price?: number;
  max_price?: number;
  q?: string;
  featured?: boolean;
  ordering?: "newest" | "-newest" | "price" | "-price";
  page?: number;
  page_size?: number;
};
