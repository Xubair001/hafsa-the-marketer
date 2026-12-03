import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { getOrderInvoice } from "@/features/orders/api/get-orders";
import { PrintButton } from "@/features/orders/components/PrintButton";
import { SITE_NAME } from "@/lib/config";
import { formatPrice } from "@/lib/format-price";
import { STORE_INFO } from "@/lib/store-info";

// An invoice is private: it must never be indexed.
export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

export default function InvoicePage({ params }: PageProps<"/orders/[id]/invoice">) {
  return (
    <Container className="max-w-3xl py-10 print:max-w-none print:p-0">
      <Suspense fallback={<Skeleton className="h-[40rem]" />}>
        <InvoiceContent params={params} />
      </Suspense>
    </Container>
  );
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });

async function InvoiceContent({ params }: Pick<PageProps<"/orders/[id]/invoice">, "params">) {
  const { id } = await params;
  const order = await getOrderInvoice(id);
  if (!order) notFound();
  const address = order.delivery_address;
  const addressLines = [address.line_1, address.line_2, [address.city, address.postal_code].filter(Boolean).join(" "), address.state_or_province, address.country_code === "PK" ? "Pakistan" : address.country_code].filter(Boolean);

  return (
    <article aria-label={`Invoice ${order.number}`} className="border border-line bg-canvas p-8 sm:p-12 print:border-0 print:p-0">
      <div className="mb-8 flex justify-end print:hidden">
        <PrintButton />
      </div>

      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-8">
        <div>
          <p className="font-display text-3xl tracking-[0.06em]">Hafsa</p>
          <p className="text-[0.65rem] uppercase tracking-[0.35em] text-muted">The Marketer</p>
          <address className="mt-4 text-sm not-italic text-muted">
            {STORE_INFO.address && <span className="block">{STORE_INFO.address}</span>}
            {STORE_INFO.email && <span className="block">{STORE_INFO.email}</span>}
            {STORE_INFO.phone && <span className="block">{STORE_INFO.phone}</span>}
          </address>
        </div>
        <div className="text-right">
          <h1 className="text-4xl">Invoice</h1>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-end gap-3"><dt className="text-muted">Number</dt><dd>{order.number}</dd></div>
            <div className="flex justify-end gap-3"><dt className="text-muted">Date</dt><dd>{dateFormatter.format(new Date(order.created_at))}</dd></div>
            <div className="flex justify-end gap-3"><dt className="text-muted">Payment</dt><dd>{order.payment_method_label} ({order.payment_status})</dd></div>
          </dl>
        </div>
      </header>

      <section aria-labelledby="bill-to" className="py-8">
        <h2 id="bill-to" className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted">Deliver to</h2>
        <p className="text-sm leading-relaxed">
          <strong>{address.recipient_name}</strong>
          {addressLines.map((line) => (<span key={line} className="block">{line}</span>))}
        </p>
      </section>

      <table className="w-full text-sm">
        <caption className="sr-only">Items on invoice {order.number}</caption>
        <thead>
          <tr className="border-y border-line text-left text-xs uppercase tracking-[0.15em] text-muted">
            <th scope="col" className="py-3 font-medium">Item</th>
            <th scope="col" className="py-3 text-right font-medium">Price</th>
            <th scope="col" className="py-3 text-right font-medium">Qty</th>
            <th scope="col" className="py-3 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {order.items.map((item) => (
            <tr key={`${item.product_code}-${item.size}`}>
              <td className="py-3">{item.product_name} <span className="text-muted">{item.product_code} &middot; {item.size}</span></td>
              <td className="py-3 text-right">{formatPrice(item.unit_price_minor, order.currency)}</td>
              <td className="py-3 text-right">{item.quantity}</td>
              <td className="py-3 text-right">{formatPrice(item.line_total_minor, order.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto mt-6 w-full max-w-xs space-y-2 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal_minor, order.currency)}</dd></div>
        {order.discount_minor > 0 && (
          <div className="flex justify-between"><dt>Discount{order.coupon_code && ` (${order.coupon_code})`}</dt><dd>&minus;{formatPrice(order.discount_minor, order.currency)}</dd></div>
        )}
        <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping_minor === 0 ? "Free" : formatPrice(order.shipping_minor, order.currency)}</dd></div>
        <div className="flex justify-between border-t border-line pt-3 text-lg"><dt>Total</dt><dd>{formatPrice(order.total_minor, order.currency)}</dd></div>
      </dl>

      <footer className="mt-12 border-t border-line pt-6 text-center text-xs text-muted">
        Thank you for shopping with {SITE_NAME}.
      </footer>
    </article>
  );
}
