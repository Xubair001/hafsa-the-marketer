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
  updated_at: string;
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

/** The query the API understands (prices in paisa). */
export type ProductQuery = {
  category?: string;
  size?: string[];
  min_price?: number;
  max_price?: number;
  in_stock?: boolean;
  q?: string;
  featured?: boolean;
  ordering?: "newest" | "-newest" | "price" | "-price";
  page?: number;
  page_size?: number;
};

export type FilterFacets = {
  sizes: { value: string; label: string; count: number }[];
  price: { min_minor: number | null; max_minor: number | null };
  fabrics: { value: string; count: number }[];
  product_count: number;
};

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export type ProductImage = {
  id: number;
  image: string;
  alt_text: string;
  position: number;
};

export type ProductVariant = {
  id: number;
  sku: string;
  size: string;
  price_minor: number;
  compare_at_price_minor: number | null;
  currency: string;
  stock_status: StockStatus;
  max_quantity: number;
};

export type ProductDetail = ProductListItem & {
  description: string;
  fabric: string;
  care_instructions: string;
  size_chart: string;
  seo_title: string;
  seo_description: string;
  images: ProductImage[];
  variants: ProductVariant[];
};
