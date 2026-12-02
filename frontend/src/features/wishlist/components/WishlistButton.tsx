"use client";

import { useState } from "react";

import { IconButton } from "@/components/ui/Button";
import { HeartIcon } from "@/components/ui/icons";
import { IS_PREVIEW } from "@/lib/config";

import { toggleWishlist, useWishlist } from "../wishlist-store";

type WishlistButtonProps = {
  productId: string;
  productName: string;
  /** "card" is a round button over a product photo; "inline" is a text button on the product page. */
  variant?: "card" | "inline";
};

/** The preview has no accounts or API, so there is nothing to save to. */
export function WishlistButton(props: WishlistButtonProps) {
  return IS_PREVIEW ? null : <LiveWishlistButton {...props} />;
}

function LiveWishlistButton({ productId, productName, variant = "card" }: WishlistButtonProps) {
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
          className="group flex items-center gap-2.5 text-xs font-medium uppercase tracking-[0.18em] transition-colors duration-200 hover:text-accent-strong"
        >
          <HeartIcon
            width={18}
            height={18}
            fill={isSaved ? "currentColor" : "none"}
            className="transition-transform duration-200 group-hover:scale-110 group-active:scale-90"
          />
          {isSaved ? "Saved to wishlist" : "Save to wishlist"}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <IconButton
      appearance="overlay"
      size="md"
      onClick={handleClick}
      aria-pressed={isSaved}
      aria-label={label}
      title={label}
    >
      <HeartIcon width={18} height={18} fill={isSaved ? "currentColor" : "none"} />
    </IconButton>
  );
}
