import type { ProductQuery } from "../types";

type RawSearchParams = Record<string, string | string[] | undefined>;

const ORDERINGS: ReadonlyArray<NonNullable<ProductQuery["ordering"]>> = ["newest", "-newest", "price", "-price"];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function toPositiveInt(value: string | undefined): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

/** Turns untrusted URL query parameters into a validated product query. */
export function parseProductQuery(raw: RawSearchParams): ProductQuery {
  const ordering = first(raw.ordering);
  return {
    size: first(raw.size),
    q: first(raw.q),
    featured: first(raw.featured) === "true" ? true : undefined,
    ordering: ORDERINGS.find((allowed) => allowed === ordering),
    min_price: toPositiveInt(first(raw.min_price)),
    max_price: toPositiveInt(first(raw.max_price)),
    page: toPositiveInt(first(raw.page)),
  };
}
