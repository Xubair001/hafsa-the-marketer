import type { ProductQuery } from "../types";
import { getProducts } from "../api/get-products";
import { LISTING_PAGE_SIZE } from "../lib/listing-state";
import { InfiniteProductGrid } from "./InfiniteProductGrid";

/** The endless part of the home page: every piece, newest first, loading as you scroll down. */
export async function ExploreMore() {
  const query: ProductQuery = { ordering: "-newest", page_size: LISTING_PAGE_SIZE };
  const first = await getProducts(query);
  return (
    <InfiniteProductGrid
      initialProducts={first.results}
      totalCount={first.count}
      initialPage={1}
      hasMore={first.next !== null}
      apiQuery={query}
      nextPageHref="/collections/all?ordering=-newest&page=2"
      storageKey="home-explore"
    />
  );
}
