import { formatPrice } from "@/lib/format-price";

type OrderTotalsProps = {
  subtotalMinor: number;
  discountMinor: number;
  couponCode: string;
  shippingMinor: number;
  totalMinor: number;
  currency: string;
  /** Shown as a row label, for example the item count. */
  subtotalLabel?: string;
};

/** Subtotal, discount, delivery and total: the same lines in the bag, at checkout and on the receipt. */
export function OrderTotals({
  subtotalMinor,
  discountMinor,
  couponCode,
  shippingMinor,
  totalMinor,
  currency,
  subtotalLabel = "Subtotal",
}: OrderTotalsProps) {
  return (
    <>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt>{subtotalLabel}</dt>
          <dd>{formatPrice(subtotalMinor, currency)}</dd>
        </div>
        {discountMinor > 0 && (
          <div className="flex justify-between text-success">
            <dt>Discount{couponCode && ` (${couponCode})`}</dt>
            <dd>&minus;{formatPrice(discountMinor, currency)}</dd>
          </div>
        )}
        <div className="flex justify-between text-muted">
          <dt>Shipping</dt>
          <dd>{shippingMinor === 0 ? "Free" : formatPrice(shippingMinor, currency)}</dd>
        </div>
      </dl>
      <p className="mt-4 flex justify-between border-t border-line pt-4 text-lg">
        <span>Total</span>
        <span>{formatPrice(totalMinor, currency)}</span>
      </p>
    </>
  );
}
