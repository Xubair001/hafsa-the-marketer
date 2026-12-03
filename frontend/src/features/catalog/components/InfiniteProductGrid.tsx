"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { TextButton } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

import { fetchProductsPage } from "../api/fetch-products-page";
import type { ProductListItem, ProductQuery } from "../types";
import { ProductGrid } from "./ProductGrid";

/** How far before the end of the list (in pixels) the next batch starts loading. */
const LOAD_AHEAD_PX = 900;
/** Remembered lists older than this are ignored (the catalog may have changed). */
const MAX_REMEMBERED_AGE_MS = 20 * 60 * 1000;

type InfiniteProductGridProps = {
  initialProducts: ProductListItem[];
  totalCount: number;
  initialPage: number;
  hasMore: boolean;
  /** The filters in force, without a page number. */
  apiQuery: ProductQuery;
  /** The next page's address: followed by search engines and by visitors without JavaScript. */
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
 * - Reaching the end of the list loads the next batch automatically, again and again, until the last piece.
 * - No buttons or page numbers. A plain link to the next page exists only for search engines and no-JavaScript visitors.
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

  // Load the next batch just before the visitor reaches the end of the list.
  // This watches the scroll position itself instead of using IntersectionObserver: that only reports
  // a change, so jumping straight to the footer (End key, dragging the scrollbar) would skip the trigger.
  const isAutoLoading = isEnhanced && hasMore && status !== "error";
  useEffect(() => {
    if (!isAutoLoading) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const end = sentinel.current;
      if (!end || isLoading.current) return;
      if (end.getBoundingClientRect().top < window.innerHeight + LOAD_AHEAD_PX) void loadMore();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule(); // the list may already be short enough to need the next batch
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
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

        {hasMore && status !== "error" && (
          <noscript>
            <a href={nextPageHref} rel="next" className="border-b border-accent pb-0.5 text-xs uppercase tracking-[0.2em]">
              Next pieces
            </a>
          </noscript>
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
