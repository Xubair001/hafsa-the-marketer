import Link from "next/link";

import { IS_PREVIEW } from "@/lib/config";
import { getFacets } from "../api/get-facets";
import { getProducts } from "../api/get-products";
import { clearFilters, hasRefinements, listingHref, toApiQuery, type ListingState } from "../lib/listing-state";
import { ActiveFilters } from "./ActiveFilters";
import { FILTER_FORM_ID, FilterForm } from "./FilterForm";
import { FiltersDisclosure } from "./FiltersDisclosure";
import { InfiniteProductGrid } from "./InfiniteProductGrid";
import { SortSelect } from "./SortSelect";

type ProductListingProps = {
  basePath: string;
  state: ListingState;
  /** Category slug; leave out to list the whole shop. */
  category?: string;
};

/** Filters, sort, active choices, results and pages: shared by category pages and search. */
export async function ProductListing({ basePath, state, category }: ProductListingProps) {
  const [products, facets] = await Promise.all([getProducts(toApiQuery(state, category)), getFacets(category, state.q)]);

  const listKey = `list:${listingHref(basePath, state)}`;
  const sortOptions = [
    state.q ? { value: "", label: "Best match" } : { value: "", label: "Newest" },
    ...(state.q ? [{ value: "-newest", label: "Newest" }] : []),
    { value: "price", label: "Price: low to high" },
    { value: "-price", label: "Price: high to low" },
  ];
  const activeCount = state.sizes.length + (state.minPrice !== undefined || state.maxPrice !== undefined ? 1 : 0) + (state.inStock ? 1 : 0);

  return (
    <div className={IS_PREVIEW ? "" : "grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12"}>
      {!IS_PREVIEW && (
        <aside aria-label="Filters">
          <FiltersDisclosure activeCount={activeCount}>
            <FilterForm basePath={basePath} state={state} facets={facets} />
          </FiltersDisclosure>
        </aside>
      )}

      <section aria-label="Results">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p role="status" className="text-sm text-muted">
            {products.count} {products.count === 1 ? "piece" : "pieces"}
          </p>
          {!IS_PREVIEW && <SortSelect formId={FILTER_FORM_ID} value={state.sort ?? ""} options={sortOptions} />}
        </div>

        <ActiveFilters basePath={basePath} state={state} />

        {products.results.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-lg">{hasRefinements(state) ? "Nothing matches that." : "Nothing here yet."}</p>
            <p className="mt-2 text-sm text-muted">
              {hasRefinements(state) ? "Try removing a filter or searching for something broader." : "Please check back soon."}
            </p>
            {hasRefinements(state) && (
              <Link href={listingHref(basePath, clearFilters({ ...state, q: undefined }))} className="mt-6 inline-block border-b border-accent pb-0.5 text-xs uppercase tracking-[0.2em]">
                Clear all filters
              </Link>
            )}
          </div>
        ) : (
          <InfiniteProductGrid
            key={listKey}
            initialProducts={products.results}
            totalCount={products.count}
            initialPage={state.page}
            hasMore={products.next !== null}
            apiQuery={toApiQuery({ ...state, page: 1 }, category)}
            nextPageHref={listingHref(basePath, { ...state, page: state.page + 1 })}
            storageKey={listKey}
          />
        )}
      </section>
    </div>
  );
}
