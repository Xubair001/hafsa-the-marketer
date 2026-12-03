"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { TextField } from "@/components/ui/TextField";
import { fetchCart } from "@/features/cart/api/cart-requests";
import { OrderTotals } from "@/features/cart/components/OrderTotals";
import type { Cart } from "@/features/cart/types";
import { ApiRequestError, apiPost } from "@/lib/api-browser";
import { formatPrice } from "@/lib/format-price";

import { placeOrder } from "../api/place-order";

export type CheckoutPrefill = {
  email?: string;
  phone_number?: string;
  recipient_name?: string;
  line_1?: string;
  line_2?: string;
  city?: string;
  state_or_province?: string;
  postal_code?: string;
};

export function CheckoutForm({ prefill, canSaveAddress = false }: { prefill: CheckoutPrefill; canSaveAddress?: boolean }) {
  const router = useRouter();
  const [cart, setCart] = useState<Cart>();
  const [loadError, setLoadError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<{ message: string; code: string }>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isActive = true;
    fetchCart()
      .then((loaded) => isActive && setCart(loaded))
      .catch(() => isActive && setLoadError(true));
    return () => {
      isActive = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    setIsSubmitting(true);
    setFormError(undefined);
    setFieldErrors({});
    try {
      const order = await placeOrder({
        email: text("email"),
        phone_number: text("phone_number").replace(/[\s-]/g, ""),
        recipient_name: text("recipient_name"),
        line_1: text("line_1"),
        line_2: text("line_2"),
        city: text("city"),
        state_or_province: text("state_or_province"),
        postal_code: text("postal_code"),
        country_code: "PK",
        payment_method: "cod",
        customer_note: text("customer_note"),
      });
      if (canSaveAddress && form.get("save_address") === "on") {
        // Best effort: the order is already placed, so a failure here must not block the confirmation.
        await apiPost("/auth/addresses/", {
          recipient_name: text("recipient_name"),
          phone_number: text("phone_number").replace(/[\s-]/g, ""),
          line_1: text("line_1"),
          line_2: text("line_2"),
          city: text("city"),
          state_or_province: text("state_or_province"),
          postal_code: text("postal_code"),
          country_code: "PK",
        }).catch(() => undefined);
      }
      router.push(`/orders/${order.public_id}`);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) {
          setFormError({ message: error.message, code: error.code });
        }
      } else {
        setFormError({ message: "Something went wrong. Please try again.", code: "unknown" });
      }
      setIsSubmitting(false);
    }
  }

  if (loadError) return <p role="alert" className="text-danger">We could not load your bag. Please refresh.</p>;
  if (!cart) return <Skeleton className="h-96" />;
  if (cart.lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="mb-6 text-muted">Your bag is empty, so there is nothing to check out.</p>
        <ButtonLink href="/collections/all?ordering=-newest">Start shopping</ButtonLink>
      </div>
    );
  }

  const error = (name: string) => fieldErrors[name]?.[0];

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-12 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-10">
        {formError && (
          <div role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
            {formError.message}{" "}
            {formError.code === "insufficient_stock" && (
              <Link href="/cart" className="border-b border-current">Review your bag</Link>
            )}
          </div>
        )}

        <section aria-labelledby="contact-heading" className="space-y-5">
          <h2 id="contact-heading" className="text-2xl">Contact</h2>
          <TextField label="Email" name="email" type="email" autoComplete="email" required defaultValue={prefill.email} error={error("email")} />
          <TextField label="Mobile number" name="phone_number" type="tel" autoComplete="tel" required placeholder="+923001234567" defaultValue={prefill.phone_number} error={error("phone_number")} hint="We call or message this number to confirm your order." />
        </section>

        <section aria-labelledby="delivery-heading" className="space-y-5">
          <h2 id="delivery-heading" className="text-2xl">Delivery address</h2>
          <TextField label="Full name" name="recipient_name" autoComplete="name" required defaultValue={prefill.recipient_name} error={error("recipient_name")} />
          <TextField label="Address" name="line_1" autoComplete="address-line1" required defaultValue={prefill.line_1} error={error("line_1")} />
          <TextField label="Apartment, floor, landmark (optional)" name="line_2" autoComplete="address-line2" defaultValue={prefill.line_2} error={error("line_2")} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="City" name="city" autoComplete="address-level2" required defaultValue={prefill.city} error={error("city")} />
            <TextField label="Province (optional)" name="state_or_province" autoComplete="address-level1" defaultValue={prefill.state_or_province} error={error("state_or_province")} />
          </div>
          <TextField label="Postal code (optional)" name="postal_code" autoComplete="postal-code" defaultValue={prefill.postal_code} error={error("postal_code")} className="sm:max-w-48" />
          <p className="text-sm text-muted">Country: Pakistan. International delivery is coming soon.</p>
          {canSaveAddress && (
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="save_address" defaultChecked={!prefill.line_1} className="h-4 w-4 accent-ink" />
              Save this address for next time
            </label>
          )}
        </section>

        <section aria-labelledby="payment-heading" className="space-y-4">
          <h2 id="payment-heading" className="text-2xl">Payment</h2>
          <fieldset className="space-y-3">
            <legend className="sr-only">Payment method</legend>
            <label className="flex cursor-pointer items-start gap-3 border border-ink p-4">
              <input type="radio" name="payment_method" value="cod" defaultChecked className="mt-1 accent-ink" />
              <span>
                <span className="block text-sm font-medium">Cash on delivery</span>
                <span className="block text-sm text-muted">Pay in cash when your order arrives.</span>
              </span>
            </label>
            <label className="flex items-start gap-3 border border-line p-4 opacity-60">
              <input type="radio" name="payment_method" value="card" disabled className="mt-1" />
              <span>
                <span className="block text-sm font-medium">Debit / credit card</span>
                <span className="block text-sm text-muted">Coming soon, with an extra 10% off.</span>
              </span>
            </label>
          </fieldset>
        </section>

        <section aria-labelledby="note-heading">
          <h2 id="note-heading" className="sr-only">Order note</h2>
          <TextField label="Note for us (optional)" name="customer_note" error={error("customer_note")} />
        </section>
      </div>

      <aside aria-labelledby="summary-heading" className="h-fit bg-surface p-6 lg:sticky lg:top-40">
        <h2 id="summary-heading" className="mb-4 text-2xl">Your order</h2>
        <ul className="divide-y divide-line text-sm">
          {cart.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-4 py-3">
              <span>
                {line.product_name} <span className="text-muted">({line.size}) &times; {line.quantity}</span>
              </span>
              <span>{formatPrice(line.line_total_minor, cart.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-line pt-4">
          <OrderTotals
            subtotalMinor={cart.subtotal_minor}
            discountMinor={cart.discount_minor}
            couponCode={cart.coupon_code}
            shippingMinor={cart.shipping_minor}
            totalMinor={cart.total_minor}
            currency={cart.currency}
          />
        </div>
        <Button type="submit" size="lg" fullWidth className="mt-6" isLoading={isSubmitting} disabled={cart.has_unavailable_lines || Boolean(cart.coupon_problem)}>
          {isSubmitting ? "Placing order..." : "Place order"}
        </Button>
        {cart.coupon_problem && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {cart.coupon_problem} <Link href="/cart" className="border-b border-current">Review your bag</Link>
          </p>
        )}
        {cart.has_unavailable_lines && (
          <p className="mt-3 text-sm text-danger">
            Some items are unavailable. <Link href="/cart" className="border-b border-current">Review your bag</Link>
          </p>
        )}
      </aside>
    </form>
  );
}
