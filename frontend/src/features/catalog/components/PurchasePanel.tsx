"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { addToCart } from "@/features/cart/api/cart-requests";
import { ApiRequestError } from "@/lib/api-browser";
import { formatPrice } from "@/lib/format-price";

import type { ProductVariant } from "../types";

type PurchasePanelProps = { variants: ProductVariant[]; productId: string; productName: string };

const SIZE_LABELS: Record<string, string> = { UNSTITCHED: "Unstitched", FREE: "Free size" };

type Feedback = { kind: "success" | "error"; message: string };

/** Size picker, price, stock message and the add-to-bag button. */
export function PurchasePanel({ variants, productId, productName }: PurchasePanelProps) {
  const firstAvailable = variants.find((variant) => variant.stock_status !== "out_of_stock");
  const [selectedId, setSelectedId] = useState<number | undefined>(firstAvailable?.id);
  const [isAdding, setIsAdding] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();

  const selected = variants.find((variant) => variant.id === selectedId);
  const isOnSale = selected?.compare_at_price_minor != null;

  async function handleAdd() {
    if (!selected) return;
    setIsAdding(true);
    setFeedback(undefined);
    try {
      await addToCart(selected.id, 1);
      setFeedback({ kind: "success", message: "Added to your bag." });
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Could not add to your bag. Please try again.";
      setFeedback({ kind: "error", message });
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <div className="space-y-6">
      {selected && (
        <p className="text-xl">
          {isOnSale && (
            <span className="mr-3 text-base text-muted line-through">
              {formatPrice(selected.compare_at_price_minor!, selected.currency)}
            </span>
          )}
          {formatPrice(selected.price_minor, selected.currency)}
        </p>
      )}

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.18em]">Size</legend>
        <div className="flex flex-wrap gap-2">
          {variants.map((variant) => {
            const isSoldOut = variant.stock_status === "out_of_stock";
            const isSelected = variant.id === selectedId;
            return (
              <button
                key={variant.id}
                type="button"
                disabled={isSoldOut}
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedId(variant.id);
                  setFeedback(undefined);
                }}
                className={`min-w-14 border px-4 py-2.5 text-sm transition-colors ${
                  isSelected ? "border-ink bg-ink text-canvas" : "border-line hover:border-ink"
                } ${isSoldOut ? "cursor-not-allowed text-muted line-through opacity-50 hover:border-line" : ""}`}
              >
                {SIZE_LABELS[variant.size] ?? variant.size}
                {isSoldOut && <span className="sr-only"> (sold out)</span>}
              </button>
            );
          })}
        </div>
        {selected?.stock_status === "low_stock" && (
          <p className="mt-3 text-sm text-danger">Only {selected.max_quantity} left in this size.</p>
        )}
        {!firstAvailable && <p className="mt-3 text-sm text-muted">This piece is currently sold out.</p>}
      </fieldset>

      <Button onClick={handleAdd} disabled={!selected || isAdding} className="w-full">
        {isAdding ? "Adding..." : firstAvailable ? "Add to bag" : "Sold out"}
      </Button>

      <WishlistButton productId={productId} productName={productName} variant="inline" />

      <div aria-live="polite" className="min-h-6 text-sm">
        {feedback?.kind === "success" && (
          <p className="text-success">
            {feedback.message}{" "}
            <Link href="/cart" className="border-b border-current">
              View bag
            </Link>
          </p>
        )}
        {feedback?.kind === "error" && <p role="alert" className="text-danger">{feedback.message}</p>}
      </div>
    </div>
  );
}
