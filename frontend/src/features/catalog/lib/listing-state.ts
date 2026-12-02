import type { ProductQuery } from "../types";

/**
 * Everything a shopper can choose on a listing page. It lives in the URL, so a filtered page can
 * be bookmarked, shared and reached with the back button. Prices are in rupees here (readable
 * in the address bar) and converted to paisa for the API.
 */
export type ListingState = {
  q?: string;
  sizes: string[];
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  featured: boolean;
  sort?: "-newest" | "price" | "-price";
  page: number;
};

export const KNOWN_SIZES = ["UNSTITCHED", "XS", "S", "M", "L", "XL", "XXL", "FREE"] as const;
const SORTS = ["-newest", "price", "-price"] as const;
const MAX_QUERY_LENGTH = 80;

type RawSearchParams = Record<string, string | string[] | undefined>;

const asList = (value: string | string[] | undefined): string[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const first = (value: string | string[] | undefined) => asList(value)[0];

function toNonNegativeInt(value: string | undefined): number | undefined {
  const parsed = Number(value);
  return value !== undefined && value !== "" && Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

/** Turns untrusted URL parameters into a validated state. Anything unrecognised is dropped. */
export function parseListingState(raw: RawSearchParams): ListingState {
  const q = first(raw.q)?.trim().slice(0, MAX_QUERY_LENGTH);
  const minPrice = toNonNegativeInt(first(raw.min_price));
  const maxPrice = toNonNegativeInt(first(raw.max_price));
  const sort = first(raw.ordering);
  const page = toNonNegativeInt(first(raw.page));

  return {
    q: q || undefined,
    sizes: KNOWN_SIZES.filter((size) => asList(raw.size).includes(size)),
    minPrice,
    // A reversed range would match nothing: keep only the sensible half.
    maxPrice: minPrice !== undefined && maxPrice !== undefined && maxPrice < minPrice ? undefined : maxPrice,
    inStock: first(raw.in_stock) === "true",
    featured: first(raw.featured) === "true",
    sort: SORTS.find((allowed) => allowed === sort),
    page: page && page > 0 ? page : 1,
  };
}

/** Pieces per batch in shop lists: small enough to load fast, large enough to fill a screen. */
export const LISTING_PAGE_SIZE = 12;

export function toApiQuery(state: ListingState, category?: string): ProductQuery {
  return {
    category,
    q: state.q,
    size: state.sizes.length > 0 ? state.sizes : undefined,
    min_price: state.minPrice === undefined ? undefined : state.minPrice * 100,
    max_price: state.maxPrice === undefined ? undefined : state.maxPrice * 100,
    in_stock: state.inStock || undefined,
    featured: state.featured || undefined,
    ordering: state.sort,
    page_size: LISTING_PAGE_SIZE,
    page: state.page > 1 ? state.page : undefined,
  };
}

/** The address for a state, without the default values, so URLs stay short and clean. */
export function listingHref(basePath: string, state: ListingState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  for (const size of state.sizes) params.append("size", size);
  if (state.minPrice !== undefined) params.set("min_price", String(state.minPrice));
  if (state.maxPrice !== undefined) params.set("max_price", String(state.maxPrice));
  if (state.inStock) params.set("in_stock", "true");
  if (state.featured) params.set("featured", "true");
  if (state.sort) params.set("ordering", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/** True when the shopper narrowed or re-sorted the list (page numbers alone do not count). */
export function hasRefinements(state: ListingState): boolean {
  return Boolean(
    state.q || state.sizes.length || state.minPrice !== undefined || state.maxPrice !== undefined ||
      state.inStock || state.featured || state.sort,
  );
}

export const clearFilters = (state: ListingState): ListingState => ({
  q: state.q,
  sizes: [],
  inStock: false,
  featured: false,
  page: 1,
});
