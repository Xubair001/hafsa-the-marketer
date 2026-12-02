"use client";

import { useEffect, useState } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProductGrid } from "@/features/catalog/components/ProductGrid";
import type { ProductListItem } from "@/features/catalog/types";
import { apiGet } from "@/lib/api-browser";

import { useWishlist } from "../wishlist-store";

type WishlistResponse = { count: number; results: ProductListItem[] };

export function WishlistView() {
  const [items, setItems] = useState<ProductListItem[]>();
  const [failed, setFailed] = useState(false);
  const { ids } = useWishlist();

  useEffect(() => {
    let isActive = true;
    apiGet<WishlistResponse>("/wishlist/")
      .then((response) => isActive && setItems(response.results))
      .catch(() => isActive && setFailed(true));
    return () => {
      isActive = false;
    };
  }, []);

  if (failed) return <p role="alert" className="text-danger">We could not load your wishlist. Please refresh the page.</p>;
  if (!items) return <Skeleton className="h-96" />;

  // A heart tapped off on this page removes the piece straight away.
  const visible = items.filter((item) => ids.has(item.public_id));
  if (visible.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="mb-2 text-lg">Nothing saved yet.</p>
        <p className="mb-8 text-sm text-muted">Tap the heart on any piece to keep it here for later.</p>
        <ButtonLink href="/collections/all?ordering=-newest">Start browsing</ButtonLink>
      </div>
    );
  }
  return (
    <>
      <p role="status" className="mb-6 text-sm text-muted">
        {visible.length} {visible.length === 1 ? "piece" : "pieces"} saved
      </p>
      <ProductGrid products={visible} />
    </>
  );
}
