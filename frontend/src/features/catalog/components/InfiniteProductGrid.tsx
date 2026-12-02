"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { ButtonLink, TextButton } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

import { fetchProductsPage } from "../api/fetch-products-page";
import type { ProductListItem, ProductQuery } from "../types";
import { ProductGrid } from "./ProductGrid";

/** After this many automatic loads a button takes over, so the footer can always be reached. */
const AUTO_LOAD_BATCHES = 3;
/** Remembered lists older than this are ignored (the catalog may have changed). */
const MAX_REMEMBERED_AGE_MS = 20 * 60 * 1000;

type InfiniteProductGridProps = {
  initialProducts: ProductListItem[];
  totalCount: number;
  initialPage: number;
  hasMore: boolean;
  /** The filters in force, without a page number. */
  apiQuery: ProductQuery;
  /** Where "Show more" goes without JavaScript (and for search engines): the next page's address. */
  nextPageHref: string;
  /** Identifies this exact list (filters and sort) so it can be remembered. */
  storageKey: string;
};

type Remembered = {
  items: ProductListItem[];
  nextPage: number;
  hasMore: boolean;
  scrollY: number;
  firstId: string | undefined;
  savedAt: number;
};

/**
 * A product list that keeps loading as you scroll.
 *
 * - The first page is rendered by the server, so it is instant and indexable.
 * - Reaching the end loads the next page; after a few automatic loads a "Show more" button appears.
 * - "Show more" is a real link to the next page, so it works without JavaScript too.
 * - Open a product and press Back: the loaded list and your place in it come back.
 */
export function InfiniteProductGrid({
  initialProducts,
  totalCount,
  initialPage,
  hasMore: initialHasMore,
  apiQuery,
  nextPageHref,
  storageKey,
}: InfiniteProductGridProps) {
  const [items, setItems] = useState(initialProducts);
  const [nextPage, setNextPage] = useState(initialPage + 1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [announcement, setAnnouncement] = useState("");
  // false on the server and during hydration, true once JavaScript is running in the browser
  const isEnhanced = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [autoLoads, setAutoLoads] = useState(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const isLoading = useRef(false);

  const loadMore = useCallback(async () => {
    if (isLoading.current || !hasMore) return;
    isLoading.current = true;
    setStatus("loading");
    try {
      const page = await fetchProductsPage(apiQuery, nextPage);
      if (!page) {
        setHasMore(false);
        setStatus("idle");
        return;
      }
      setItems((current) => {
        const known = new Set(current.map((product) => product.public_id));
        const fresh = page.results.filter((product) => !known.has(product.public_id));
        setAnnouncement(`Loaded ${fresh.length} more pieces. Showing ${current.length + fresh.length} of ${totalCount}.`);
        return [...current, ...fresh];
      });
      setNextPage((current) => current + 1);
      setHasMore(page.next !== null);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      isLoading.current = false;
    }
  }, [apiQuery, hasMore, nextPage, totalCount]);

  // Switch on the JavaScript behaviour, and bring back a list the visitor left a moment ago.
  useEffect(() => {
    try {
      const saved: Remembered | null = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (
        saved &&
        saved.firstId === initialProducts[0]?.public_id &&
        Date.now() - saved.savedAt < MAX_REMEMBERED_AGE_MS &&
        saved.items.length > initialProducts.length
      ) {
        // Restoring from sessionStorage can only happen in the browser, after hydration.
        /* eslint-disable react-hooks/set-state-in-effect */
        setItems(saved.items);
        setNextPage(saved.nextPage);
        setHasMore(saved.hasMore);
        setAutoLoads(AUTO_LOAD_BATCHES); // they already scrolled this far: no more surprises
        /* eslint-enable react-hooks/set-state-in-effect */
        requestAnimationFrame(() => window.scrollTo({ top: saved.scrollY, behavior: "instant" }));
      }
    } catch {
      // Storage unavailable or corrupt: just start from the first page.
    }
  }, [initialProducts, storageKey]);

  // Remember how far the visitor has got, so Back returns them to the same spot.
  useEffect(() => {
    if (!isEnhanced) return;
    let timer: ReturnType<typeof setTimeout>;
    const save = () => {
      try {
        const snapshot: Remembered = {
          items, nextPage, hasMore, scrollY: window.scrollY, firstId: initialProducts[0]?.public_id, savedAt: Date.now(),
        };
        sessionStorage.setItem(storageKey, JSON.stringify(snapshot));
      } catch {
        // Over quota or blocked: not worth interrupting shopping for.
      }
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    save();
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
    };
  }, [isEnhanced, items, nextPage, hasMore, initialProducts, storageKey]);

  // Load the next page just before the visitor reaches the end of the list.
  const isAutoLoading = isEnhanced && hasMore && autoLoads < AUTO_LOAD_BATCHES && status !== "error";
  useEffect(() => {
    const element = sentinel.current;
    if (!isAutoLoading || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoading.current) {
          setAutoLoads((count) => count + 1);
          void loadMore();
        }
      },
      { rootMargin: "700px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [isAutoLoading, loadMore, items.length]);

  const skeletons =
    status === "loading"
      ? Array.from({ length: 4 }, (_, index) => (
          <li key={`loading-${index}`} aria-hidden className="space-y-3">
            <Skeleton className="aspect-[3/4]" />
            <Skeleton className="mx-auto h-5 w-2/3" />
            <Skeleton className="mx-auto h-4 w-1/3" />
          </li>
        ))
      : null;

  return (
    <div>
      <ProductGrid products={items} priorityCount={4} trailing={skeletons} />

      <p role="status" className="sr-only">{announcement}</p>

      {/* The trigger point for automatic loading. */}
      <div ref={sentinel} aria-hidden className="h-px" />

      <div className="mt-12 flex flex-col items-center gap-4 text-center">
        {status === "error" && (
          <>
            <p role="alert" className="text-sm text-danger">We could not load more pieces. Please check your connection.</p>
            <TextButton onClick={() => void loadMore()}>Try again</TextButton>
          </>
        )}

        {hasMore && status !== "error" && (!isEnhanced || !isAutoLoading) && (
          // A real link, so it works without JavaScript and search engines can follow it.
          <ButtonLink
            href={nextPageHref}
            rel="next"
            variant="outline"
            size="lg"
            onClick={(event) => {
              if (!isEnhanced) return;
              event.preventDefault();
              void loadMore();
            }}
            aria-disabled={status === "loading"}
          >
            {status === "loading" ? "Loading..." : "Show more pieces"}
          </ButtonLink>
        )}

        {!hasMore && totalCount > 0 && (
          <>
            <p className="text-sm text-muted">You have seen all {totalCount} {totalCount === 1 ? "piece" : "pieces"}.</p>
            {items.length > 12 && <TextButton onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to top</TextButton>}
          </>
        )}
      </div>
    </div>
  );
}
