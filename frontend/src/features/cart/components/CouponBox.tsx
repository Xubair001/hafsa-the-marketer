"use client";

import { useState, type FormEvent } from "react";

import { Button, TextButton } from "@/components/ui/Button";
import { ApiRequestError } from "@/lib/api-browser";

import { applyCoupon, removeCoupon } from "../api/cart-requests";
import type { Cart } from "../types";

type CouponBoxProps = { cart: Cart; onChange: (cart: Cart) => void };

/** Where a customer types a discount code, sees it applied, or removes it. */
export function CouponBox({ cart, onChange }: CouponBoxProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function run(action: () => Promise<Cart>) {
    setIsBusy(true);
    setError(undefined);
    try {
      onChange(await action());
      setCode("");
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (code.trim()) void run(() => applyCoupon(code.trim()));
  }

  if (cart.coupon_code) {
    return (
      <div className="mt-6 border-t border-line pt-5 text-sm">
        <p className="flex items-center justify-between gap-3">
          <span>
            Code <strong className="tracking-[0.1em]">{cart.coupon_code}</strong>{" "}
            {cart.coupon_problem ? <span className="text-danger">is not applied</span> : <span className="text-success">applied</span>}
          </span>
          <TextButton onClick={() => void run(removeCoupon)} disabled={isBusy} aria-label="Remove discount code">Remove</TextButton>
        </p>
        {cart.coupon_problem && <p role="alert" className="mt-2 text-danger">{cart.coupon_problem}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 border-t border-line pt-5" aria-label="Discount code">
      <label htmlFor="coupon-code" className="mb-2 block text-xs font-medium uppercase tracking-[0.18em]">Discount code</label>
      <div className="flex gap-2">
        <input
          id="coupon-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={32}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "coupon-error" : undefined}
          className="min-w-0 flex-1 border border-line bg-canvas px-3 py-2 text-sm uppercase outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20"
        />
        <Button type="submit" variant="outline" size="sm" isLoading={isBusy} disabled={!code.trim()}>Apply</Button>
      </div>
      {error && <p id="coupon-error" role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </form>
  );
}
