import Link from "next/link";

import { Button } from "@/components/ui/Button";

import { clearFilters, listingHref, type ListingState } from "../lib/listing-state";
import type { FilterFacets } from "../types";

export const FILTER_FORM_ID = "filters";

type FilterFormProps = { basePath: string; state: ListingState; facets: FilterFacets };

/**
 * A plain GET form: submitting it puts the choices in the address bar. It works without
 * JavaScript, the browser's back button undoes it, and the result is a shareable link.
 */
export function FilterForm({ basePath, state, facets }: FilterFormProps) {
  const lowestRupees = facets.price.min_minor === null ? undefined : Math.floor(facets.price.min_minor / 100);
  const highestRupees = facets.price.max_minor === null ? undefined : Math.ceil(facets.price.max_minor / 100);
  const inputClasses = "w-full border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink";

  return (
    <form id={FILTER_FORM_ID} action={basePath} method="get" className="space-y-7" aria-label="Filter products">
      {state.q && <input type="hidden" name="q" value={state.q} />}
      {state.featured && <input type="hidden" name="featured" value="true" />}

      {facets.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-xs font-medium uppercase tracking-[0.18em]">Size</legend>
          <ul className="space-y-2">
            {facets.sizes.map((size) => (
              <li key={size.value}>
                <label className="flex cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name="size"
                    value={size.value}
                    defaultChecked={state.sizes.includes(size.value)}
                    className="h-4 w-4 accent-ink"
                  />
                  {size.label}
                  <span className="text-muted">({size.count})</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.18em]">Price (Rs.)</legend>
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label htmlFor="min-price" className="sr-only">Minimum price in rupees</label>
            <input id="min-price" name="min_price" type="number" inputMode="numeric" min={0} step={500}
              defaultValue={state.minPrice} placeholder={lowestRupees === undefined ? "Min" : String(lowestRupees)} className={inputClasses} />
          </div>
          <span aria-hidden className="text-muted">&ndash;</span>
          <div className="flex-1">
            <label htmlFor="max-price" className="sr-only">Maximum price in rupees</label>
            <input id="max-price" name="max_price" type="number" inputMode="numeric" min={0} step={500}
              defaultValue={state.maxPrice} placeholder={highestRupees === undefined ? "Max" : String(highestRupees)} className={inputClasses} />
          </div>
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" name="in_stock" value="true" defaultChecked={state.inStock} className="h-4 w-4 accent-ink" />
        In stock only
      </label>

      <div className="flex items-center gap-4">
        <Button type="submit" className="flex-1">Apply</Button>
        <Link href={listingHref(basePath, clearFilters(state))} className="text-xs uppercase tracking-[0.15em] text-muted hover:text-ink">
          Clear
        </Link>
      </div>
    </form>
  );
}
