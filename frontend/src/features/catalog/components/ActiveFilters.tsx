import Link from "next/link";

import { formatPrice } from "@/lib/format-price";

import { clearFilters, hasRefinements, listingHref, type ListingState } from "../lib/listing-state";

type Chip = { label: string; href: string };

function describePrice(state: ListingState): string | undefined {
  const { minPrice, maxPrice } = state;
  if (minPrice !== undefined && maxPrice !== undefined) return `${formatPrice(minPrice * 100)} – ${formatPrice(maxPrice * 100)}`;
  if (minPrice !== undefined) return `From ${formatPrice(minPrice * 100)}`;
  if (maxPrice !== undefined) return `Up to ${formatPrice(maxPrice * 100)}`;
  return undefined;
}

/** One removable chip per active choice, so the shopper can always see and undo what narrowed the list. */
export function ActiveFilters({ basePath, state }: { basePath: string; state: ListingState }) {
  const without = (changes: Partial<ListingState>) => listingHref(basePath, { ...state, page: 1, ...changes });
  const chips: Chip[] = [];

  if (state.q) chips.push({ label: `Search: “${state.q}”`, href: without({ q: undefined }) });
  for (const size of state.sizes) {
    chips.push({ label: `Size ${size === "UNSTITCHED" ? "Unstitched" : size}`, href: without({ sizes: state.sizes.filter((s) => s !== size) }) });
  }
  const price = describePrice(state);
  if (price) chips.push({ label: price, href: without({ minPrice: undefined, maxPrice: undefined }) });
  if (state.inStock) chips.push({ label: "In stock", href: without({ inStock: false }) });
  if (state.featured) chips.push({ label: "Trendsetters", href: without({ featured: false }) });

  if (chips.length === 0) return null;
  return (
    <ul className="mb-6 flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <li key={chip.label}>
          <Link
            href={chip.href}
            aria-label={`Remove filter: ${chip.label}`}
            className="flex items-center gap-2 border border-line bg-surface/60 px-3 py-1.5 text-sm hover:border-ink"
          >
            {chip.label}
            <span aria-hidden className="text-muted">&times;</span>
          </Link>
        </li>
      ))}
      {hasRefinements(state) && chips.length > 1 && (
        <li>
          <Link href={listingHref(basePath, clearFilters({ ...state, q: undefined }))} className="px-2 text-xs uppercase tracking-[0.15em] text-muted hover:text-ink">
            Clear all
          </Link>
        </li>
      )}
    </ul>
  );
}
