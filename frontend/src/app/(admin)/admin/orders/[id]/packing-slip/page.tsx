import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminOrder } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { PrintButton } from "@/features/orders/components/PrintButton";

export const metadata: Metadata = { title: "Packing slip" };

export default function PackingSlipPage({ params }: PageProps<"/admin/orders/[id]/packing-slip">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <SlipContent params={params} />
    </Suspense>
  );
}

/** For the person boxing the order: what to pack and where it goes. No prices, no payment details. */
async function SlipContent({ params }: Pick<PageProps<"/admin/orders/[id]/packing-slip">, "params">) {
  const { id } = await params;
  const order = await getAdminOrder(id);
  const addressLines = [
    order.line_1,
    order.line_2,
    [order.city, order.postal_code].filter(Boolean).join(" "),
    order.state_or_province,
    order.country_code === "PK" ? "Pakistan" : order.country_code,
  ].filter(Boolean);
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <article aria-label={`Packing slip ${order.number}`} className="mx-auto max-w-3xl border border-line bg-canvas p-8 print:max-w-none print:border-0 print:p-0">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link href={`/admin/orders/${order.id}`} className="text-sm text-muted hover:text-ink">&larr; Back to order</Link>
        <PrintButton />
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="font-display text-3xl tracking-[0.06em]">Hafsa</p>
          <p className="text-[0.65rem] uppercase tracking-[0.35em] text-muted">The Marketer</p>
        </div>
        <div className="text-right">
          <h1 className="text-3xl">Packing slip</h1>
          <p className="mt-2 text-sm">Order {order.number}</p>
          <p className="text-sm text-muted">{formatDateTime(order.created_at)}</p>
        </div>
      </header>

      <section aria-labelledby="ship-to" className="py-6">
        <h2 id="ship-to" className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted">Ship to</h2>
        <p className="text-sm leading-relaxed">
          <strong>{order.recipient_name}</strong>
          {addressLines.map((line) => (<span key={line} className="block">{line}</span>))}
          {order.phone_number && <span className="block">{order.phone_number}</span>}
        </p>
        {(order.courier_name || order.tracking_number) && (
          <p className="mt-3 text-sm text-muted">
            {[order.courier_name, order.tracking_number].filter(Boolean).join(" · ")}
          </p>
        )}
        {order.customer_note && (
          <p className="mt-3 border border-line px-3 py-2 text-sm"><strong>Customer note:</strong> {order.customer_note}</p>
        )}
      </section>

      <table className="w-full text-sm">
        <caption className="sr-only">Items to pack for order {order.number}</caption>
        <thead>
          <tr className="border-y border-line text-left text-xs uppercase tracking-[0.15em] text-muted">
            <th scope="col" className="w-10 py-3 font-medium"><span className="sr-only">Packed</span></th>
            <th scope="col" className="py-3 font-medium">Item</th>
            <th scope="col" className="py-3 font-medium">SKU</th>
            <th scope="col" className="py-3 font-medium">Size</th>
            <th scope="col" className="py-3 text-right font-medium">Qty</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {order.items.map((item) => (
            <tr key={item.sku}>
              <td className="py-3"><span aria-hidden className="inline-block h-4 w-4 border border-ink" /></td>
              <td className="py-3">{item.product_name} <span className="text-muted">{item.product_code}</span></td>
              <td className="py-3 text-muted">{item.sku}</td>
              <td className="py-3">{item.size}</td>
              <td className="py-3 text-right font-medium">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-right text-sm">Total pieces: <strong>{pieces}</strong></p>
    </article>
  );
}
