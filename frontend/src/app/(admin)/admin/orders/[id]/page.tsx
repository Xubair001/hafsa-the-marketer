import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminOrder } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { DeliveryDetailsForm } from "@/features/admin/orders/DeliveryDetailsForm";
import { OrderActions } from "@/features/admin/orders/OrderActions";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Order" };

const CARD = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";

export default function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <OrderContent params={params} />
    </Suspense>
  );
}

async function OrderContent({ params }: Pick<PageProps<"/admin/orders/[id]">, "params">) {
  const { id } = await params;
  const order = await getAdminOrder(id);

  return (
    <>
      <p className="mb-4 text-sm"><Link href="/admin/orders" className="text-muted hover:text-ink">&larr; All orders</Link></p>
      <PageHeader
        title={`Order ${order.number}`}
        description={`Placed ${formatDateTime(order.created_at)}`}
        actions={<StatusBadge value={order.status} label={order.status_label} />}
      />

      <div className="grid gap-8 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-8">
          <section className={CARD} aria-labelledby="items-heading">
            <h2 id="items-heading" className="mb-4 text-xl">Items</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.15em] text-muted">
                <tr><th className="pb-2 font-medium">Product</th><th className="pb-2 font-medium">Size</th><th className="pb-2 text-right font-medium">Qty</th><th className="pb-2 text-right font-medium">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {order.items.map((item) => (
                  <tr key={item.sku}>
                    <td className="py-2.5">{item.product_name}<span className="block text-xs text-muted">{item.product_code} &middot; {formatPrice(item.unit_price_minor, order.currency)} each</span></td>
                    <td className="py-2.5">{item.size}</td>
                    <td className="py-2.5 text-right">{item.quantity}</td>
                    <td className="py-2.5 text-right">{formatPrice(item.line_total_minor, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal_minor, order.currency)}</dd></div>
              {order.discount_minor > 0 && (
                <div className="flex justify-between text-success"><dt>Discount{order.coupon_code && ` (${order.coupon_code})`}</dt><dd>&minus;{formatPrice(order.discount_minor, order.currency)}</dd></div>
              )}
              <div className="flex justify-between text-muted"><dt>Shipping</dt><dd>{order.shipping_minor ? formatPrice(order.shipping_minor, order.currency) : "Free"}</dd></div>
              <div className="flex justify-between pt-2 text-lg"><dt>Total</dt><dd>{formatPrice(order.total_minor, order.currency)}</dd></div>
            </dl>
            <p className="mt-4 flex justify-end gap-6">
              <Link href={`/admin/orders/${order.id}/packing-slip`} className="border-b border-accent pb-0.5 text-xs uppercase tracking-[0.18em] hover:text-accent-strong">
                Packing slip
              </Link>
              <Link href={`/orders/${order.public_id}/invoice`} className="border-b border-accent pb-0.5 text-xs uppercase tracking-[0.18em] hover:text-accent-strong">
                Open invoice
              </Link>
            </p>
          </section>

          <section className={CARD} aria-labelledby="timeline-heading">
            <h2 id="timeline-heading" className="mb-4 text-xl">Timeline</h2>
            <ol className="space-y-4 text-sm">
              {[...order.history].reverse().map((entry, index) => (
                <li key={`${entry.created_at}-${index}`} className="border-l-2 border-line pl-4">
                  <p>
                    {entry.from_status === entry.to_status ? (
                      <span className="font-medium">Note</span>
                    ) : (
                      <span className="font-medium capitalize">{entry.to_status}</span>
                    )}
                    {entry.note && <span className="text-muted"> &mdash; {entry.note}</span>}
                  </p>
                  <p className="text-xs text-muted">{formatDateTime(entry.created_at)}{entry.changed_by ? ` by ${entry.changed_by}` : ""}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-8">
          <section className={CARD} aria-labelledby="customer-heading">
            <h2 id="customer-heading" className="mb-3 text-xl">Customer</h2>
            <p className="text-sm">{order.recipient_name}</p>
            <p className="text-sm"><a href={`tel:${order.phone_number}`} className="hover:text-accent-strong">{order.phone_number}</a></p>
            <p className="text-sm"><a href={`mailto:${order.email}`} className="hover:text-accent-strong">{order.email}</a></p>
            <h3 className="mb-1 mt-5 text-xs font-sans uppercase tracking-[0.18em] text-muted">Delivery address</h3>
            <address className="text-sm not-italic">
              {order.line_1}<br />
              {order.line_2 && <>{order.line_2}<br /></>}
              {order.city}{order.state_or_province && `, ${order.state_or_province}`} {order.postal_code}<br />
              {order.country_code}
            </address>
            {order.customer_note && (
              <>
                <h3 className="mb-1 mt-5 text-xs font-sans uppercase tracking-[0.18em] text-muted">Customer note</h3>
                <p className="text-sm">{order.customer_note}</p>
              </>
            )}
            <h3 className="mb-1 mt-5 text-xs font-sans uppercase tracking-[0.18em] text-muted">Payment</h3>
            <p className="flex items-center gap-2 text-sm">{order.payment_method_label} <StatusBadge value={order.payment_status} /></p>
            <DeliveryDetailsForm order={order} />
          </section>

          <section className={CARD}>
            <OrderActions order={order} />
          </section>
        </div>
      </div>
    </>
  );
}
