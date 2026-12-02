"use client";

import { useWishlist } from "../wishlist-store";

/** Small badge on the header heart. */
export function WishlistCount() {
  const { ids } = useWishlist();
  if (ids.size === 0) return null;
  return (
    <span
      aria-label={`${ids.size} saved items`}
      className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[0.6rem] font-medium text-canvas"
    >
      {ids.size}
    </span>
  );
}
