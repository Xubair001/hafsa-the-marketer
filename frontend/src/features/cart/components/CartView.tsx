"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiRequestError } from "@/lib/api-browser";
import { formatPrice } from "@/lib/format-price";

import { fetchCart, removeCartItem, setCartItemQuantity } from "../api/cart-requests";
import type { Cart, CartLine } from "../types";

const SIZE_LABELS: Record<string, string> = { UNSTITCHED: "Unstitched", FREE: "Free size" };

export function CartView() {
  const [cart, setCart] = useState<Cart>();
  const [error, setError] = useState<string>();
  const [busyLineId, setBusyLineId] = useState<number>();

  useEffect(() => {
    let isActive = true;
    fetchCart()
      .then((loaded) => isActive && setCart(loaded))
      .catch(() => isActive && setError("We could not load your bag. Please refresh the page."));
    return () => {
      isActive = false;
    };
  }, []);

  async function update(lineId: number, action: () => Promise<Cart>) {
    setBusyLineId(lineId);
    setError(undefined);
    try {
      setCart(await action());
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusyLineId(undefined);
    }
  }

  if (!cart) {
    return error ? (
      <p role="alert" className="text-danger">{error}</p>
    ) : (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="mb-6 text-muted">Your bag is empty.</p>
        <ButtonLink href="/collections/all?ordering=-newest">Start shopping</ButtonLink>
      </div>
    );
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
      <div>
        {error && <p role="alert" className="mb-4 border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
        {cart.has_unavailable_lines && (
          <p role="alert" className="mb-4 border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
            Some items are no longer available in the quantity you chose. Please adjust them to continue.
          </p>
        )}
        <ul className="divide-y divide-line border-y border-line">
          {cart.lines.map((line) => (
            <CartLineRow
              key={line.id}
              line={line}
              currency={cart.currency}
              isBusy={busyLineId === line.id}
              onQuantityChange={(quantity) => update(line.id, () => setCartItemQuantity(line.id, quantity))}
              onRemove={() => update(line.id, () => removeCartItem(line.id))}
            />
          ))}
        </ul>
      </div>

      <aside aria-labelledby="summary-heading" className="h-fit bg-surface p-6">
        <h2 id="summary-heading" className="mb-4 text-2xl">Order summary</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal ({cart.item_count} {cart.item_count === 1 ? "item" : "items"})</dt>
            <dd>{formatPrice(cart.subtotal_minor, cart.currency)}</dd>
          </div>
          <div className="flex justify-between text-muted">
            <dt>Shipping</dt>
            <dd>Free</dd>
          </div>
        </dl>
        <p className="mt-4 flex justify-between border-t border-line pt-4 text-lg">
          <span>Total</span>
          <span>{formatPrice(cart.subtotal_minor, cart.currency)}</span>
        </p>
        <ButtonLink
          href="/checkout"
          className={`mt-6 w-full ${cart.has_unavailable_lines ? "pointer-events-none opacity-50" : ""}`}
          aria-disabled={cart.has_unavailable_lines}
        >
          Checkout
        </ButtonLink>
        <Link href="/collections/all" className="mt-4 block text-center text-xs uppercase tracking-[0.18em] text-muted hover:text-ink">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}

type CartLineRowProps = {
  line: CartLine;
  currency: string;
  isBusy: boolean;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
};

function CartLineRow({ line, currency, isBusy, onQuantityChange, onRemove }: CartLineRowProps) {
  const maxQuantity = Math.min(line.available_quantity, 10);
  const stepperClasses = "flex h-9 w-9 items-center justify-center border border-line text-lg transition-colors hover:border-ink disabled:opacity-40";

  return (
    <li className="flex gap-4 py-6" aria-busy={isBusy}>
      <Link href={`/products/${line.product_slug}`} className="relative aspect-[3/4] w-24 shrink-0 bg-surface sm:w-28">
        {line.image && <Image src={line.image} alt="" fill sizes="112px" className="object-cover" />}
      </Link>
      <div className="flex flex-1 flex-col justify-between">
        <div className="flex justify-between gap-4">
          <div>
            <Link href={`/products/${line.product_slug}`} className="font-display text-xl hover:text-accent-strong">
              {line.product_name}
            </Link>
            <p className="text-xs uppercase tracking-[0.18em] text-muted">
              {line.product_code} &middot; {SIZE_LABELS[line.size] ?? line.size}
            </p>
            {!line.is_available && (
              <p className="mt-1 text-sm text-danger">
                {line.available_quantity === 0 ? "Sold out" : `Only ${line.available_quantity} available`}
              </p>
            )}
          </div>
          <p className="text-sm">{formatPrice(line.line_total_minor, currency)}</p>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-3" role="group" aria-label={`Quantity for ${line.product_name}`}>
            <button
              type="button"
              className={stepperClasses}
              disabled={isBusy || line.quantity <= 1}
              onClick={() => onQuantityChange(line.quantity - 1)}
              aria-label="Decrease quantity"
            >
              &minus;
            </button>
            <span className="w-6 text-center text-sm" aria-live="polite">{line.quantity}</span>
            <button
              type="button"
              className={stepperClasses}
              disabled={isBusy || line.quantity >= maxQuantity}
              onClick={() => onQuantityChange(line.quantity + 1)}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={onRemove}
            disabled={isBusy}
            className="text-xs uppercase tracking-[0.18em] text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
