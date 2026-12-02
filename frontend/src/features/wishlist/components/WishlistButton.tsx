"use client";

import { useState } from "react";

import { HeartIcon } from "@/components/ui/icons";

import { toggleWishlist, useWishlist } from "../wishlist-store";

type WishlistButtonProps = {
  productId: string;
  productName: string;
  /** "card" is a round button over a product photo; "inline" is a text button on the product page. */
  variant?: "card" | "inline";
};

export function WishlistButton({ productId, productName, variant = "card" }: WishlistButtonProps) {
  const { ids } = useWishlist();
  const [error, setError] = useState<string>();
  const isSaved = ids.has(productId);

  async function handleClick() {
    setError(undefined);
    try {
      await toggleWishlist(productId);
    } catch {
      setError("Could not update your wishlist. Please try again.");
    }
  }

  const label = isSaved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`;

  if (variant === "inline") {
    return (
      <div>
        <button
          type="button"
          onClick={handleClick}
          aria-pressed={isSaved}
          className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] transition-colors hover:text-accent-strong"
        >
          <HeartIcon width={18} height={18} fill={isSaved ? "currentColor" : "none"} />
          {isSaved ? "Saved to wishlist" : "Save to wishlist"}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isSaved}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas/90 text-ink shadow-sm transition-colors hover:bg-canvas hover:text-accent-strong"
    >
      <HeartIcon width={18} height={18} fill={isSaved ? "currentColor" : "none"} />
    </button>
  );
}
