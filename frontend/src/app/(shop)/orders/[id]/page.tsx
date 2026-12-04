import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { TrackPurchase } from "@/components/analytics/TrackPurchase";
import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser } from "@/features/auth/api/get-session";
import { getExchangeOptions } from "@/features/exchanges/api/get-exchange-options";
import { ExchangeSection } from "@/features/exchanges/components/ExchangeSection";
import { getOrder } from "@/features/orders/api/get-orders";
import { OrderTimeline } from "@/features/orders/components/OrderTimeline";
import { formatPrice } from "@/lib/format-price";

// A private confirmation page: it must never be indexed or shared in search results.
export const metadata: Metadata = { title: "Order confirmed", robots: { index: false, follow: false } };

export default function OrderConfirmationPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <Container className="max-w-3xl py-14">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <OrderContent params={params} />
      </Suspense>
    </Container>
  );
}

async function OrderContent({ params }: Pick<PageProps<"/orders/[id]">, "params">) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  const [exchangeOptions, user] = await Promise.all([getExchangeOptions(order.public_id), getCurrentUser()]);

  return (
    <>
      <TrackPurchase
        number={order.number}
        totalMinor={order.total_minor}
        createdAt={order.created_at}
        items={order.items.map((item) => ({ id: `${item.product_code}-${item.size}`, name: item.product_name, price: item.unit_price_minor / 100, quantity: item.quantity }))}
      />
      <header className="mb-10 text-center">
        <p className="mb-3 text-xs uppercase tracking-[0.3em] text-success">Thank you</p>
        <h1 className="text-4xl sm:text-5xl">{order.status === "pending" ? "Your order is received" : `Order ${order.status_label.toLowerCase()}`}</h1>
        <p className="mt-4 text-muted">
          Order <strong className="text-ink">{order.number}</strong>.{" "}
          {order.status === "pending" ? "We will contact you shortly to confirm it." : "Here is where it is right now."}
        </p>
      </header>

      <section aria-labelledby="items-heading" className="border-y border-line py-6">
        <h2 id="items-heading" className="sr-only">Items</h2>
        <ul className="divide-y divide-line text-sm">
          {order.items.map((item) => (
            <li key={`${item.product_code}-${item.size}`} className="flex justify-between gap-4 py-3">
              <span>
                {item.product_name}{" "}
                <span className="text-muted">
                  ({item.size}) &times; {item.quantity}
                </span>
              </span>
              <span>{formatPrice(item.line_total_minor, order.currency)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal_minor, order.currency)}</dd></div>
          {order.discount_minor > 0 && (
            <div className="flex justify-between text-success"><dt>Discount{order.coupon_code && ` (${order.coupon_code})`}</dt><dd>&minus;{formatPrice(order.discount_minor, order.currency)}</dd></div>
          )}
          <div className="flex justify-between text-muted"><dt>Shipping</dt><dd>{order.shipping_minor === 0 ? "Free" : formatPrice(order.shipping_minor, order.currency)}</dd></div>
          <div className="flex justify-between pt-2 text-lg"><dt>Total</dt><dd>{formatPrice(order.total_minor, order.currency)}</dd></div>
        </dl>
      </section>

      <dl className="mt-8 grid gap-6 text-sm sm:grid-cols-3">
        <div>
          <dt className="mb-1 text-xs uppercase tracking-[0.18em] text-muted">Delivering to</dt>
          <dd>{order.delivery_to.recipient_name}, {order.delivery_to.city}</dd>
        </div>
        <div>
          <dt className="mb-1 text-xs uppercase tracking-[0.18em] text-muted">Payment</dt>
          <dd>{order.payment_method_label}</dd>
        </div>
        <div>
          <dt className="mb-1 text-xs uppercase tracking-[0.18em] text-muted">Status</dt>
          <dd>{order.status_label}</dd>
        </div>
      </dl>

      <OrderTimeline order={order} />

      <ExchangeSection orderId={order.public_id} options={exchangeOptions} isSignedIn={user !== null} />

      <div className="mt-12 flex flex-wrap justify-center gap-4">
        <ButtonLink href={`/orders/${order.public_id}/invoice`} variant="outline">View invoice</ButtonLink>
        <ButtonLink href="/collections/all?ordering=-newest" variant="outline">Continue shopping</ButtonLink>
      </div>
    </>
  );
}
