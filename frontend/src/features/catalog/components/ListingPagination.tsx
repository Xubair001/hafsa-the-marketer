import Link from "next/link";

import { listingHref, type ListingState } from "../lib/listing-state";

type ListingPaginationProps = { basePath: string; state: ListingState; hasNext: boolean };

/** Previous / next links that keep every filter and the sort order. */
export function ListingPagination({ basePath, state, hasNext }: ListingPaginationProps) {
  if (state.page === 1 && !hasNext) return null;
  const linkClasses =
    "border border-ink px-6 py-2 text-xs uppercase tracking-[0.2em] transition-colors hover:bg-ink hover:text-canvas";
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-4">
      {state.page > 1 && (
        <Link href={listingHref(basePath, { ...state, page: state.page - 1 })} rel="prev" className={linkClasses}>
          Previous
        </Link>
      )}
      <span className="text-sm text-muted">Page {state.page}</span>
      {hasNext && (
        <Link href={listingHref(basePath, { ...state, page: state.page + 1 })} rel="next" className={linkClasses}>
          Next
        </Link>
      )}
    </nav>
  );
}
