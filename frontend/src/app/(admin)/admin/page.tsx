import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getDashboard } from "@/features/admin/api/admin-server";
import { SalesBars } from "@/features/admin/dashboard/SalesBars";
import { formatDateTime } from "@/features/admin/lib/format";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="How the shop is doing right now."
        actions={<ButtonLink href="/admin/products/new">+ Add product</ButtonLink>}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}

const CARD = "border border-line p-5";

async function DashboardContent() {
  const summary = await getDashboard();
  const { currency } = summary;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className={CARD}>
          <p className="text-xs uppercase tracking-[0.18em] text-muted">Sales today</p>
          <p className="mt-2 font-display text-3xl">{formatPrice(summary.today.revenue_minor, currency)}</p>
          <p className="text-sm text-muted">{summary.today.orders} {summary.today.orders === 1 ? "order" : "orders"}</p>
        </div>
        <Link href="/admin/orders?status=pending" className={`${CARD} hover:border-ink`}>
          <p className="text-xs uppercase tracking-[0.18em] text-muted">Waiting for confirmation</p>
          <p className="mt-2 font-display text-3xl">{summary.pending_orders}</p>
          <p className="text-sm text-muted">pending orders</p>
        </Link>
        <div className={CARD}>
          <p className="text-xs uppercase tracking-[0.18em] text-muted">Low stock</p>
          <p className="mt-2 font-display text-3xl">{summary.low_stock.count}</p>
          <p className="text-sm text-muted">sizes running out</p>
        </div>
        <Link href="/admin/messages?state=open" className={`${CARD} hover:border-ink`}>
          <p className="text-xs uppercase tracking-[0.18em] text-muted">Customer messages</p>
          <p className="mt-2 font-display text-3xl">{summary.open_messages}</p>
          <p className="text-sm text-muted">waiting for a reply</p>
        </Link>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <section className={CARD} aria-labelledby="sales-heading">
          <h2 id="sales-heading" className="mb-4 text-xl">Sales, last 7 days</h2>
          <SalesBars days={summary.sales_last_7_days} currency={currency} />
        </section>

        <section className={CARD} aria-labelledby="top-heading">
          <h2 id="top-heading" className="mb-4 text-xl">Best sellers, last 30 days</h2>
          {summary.top_products_30_days.length === 0 ? (
            <p className="text-sm text-muted">No sales yet.</p>
          ) : (
            <ol className="divide-y divide-line text-sm">
              {summary.top_products_30_days.map((product) => (
                <li key={product.product_code} className="flex justify-between gap-3 py-2">
                  <span>{product.product_name} <span className="text-muted">{product.product_code}</span></span>
                  <span>{product.units} sold</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <section className={CARD} aria-labelledby="recent-heading">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="recent-heading" className="text-xl">Recent orders</h2>
            <Link href="/admin/orders" className="text-xs uppercase tracking-[0.15em] text-accent-strong">View all</Link>
          </div>
          {summary.recent_orders.length === 0 ? (
            <p className="text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {summary.recent_orders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <Link href={`/admin/orders/${order.id}`} className="font-medium hover:text-accent-strong">{order.number}</Link>
                  <span className="text-muted">{order.recipient_name}</span>
                  <StatusBadge value={order.status} label={order.status_label} />
                  <span>{formatPrice(order.total_minor, currency)}</span>
                  <span className="w-full text-xs text-muted sm:w-auto">{formatDateTime(order.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={CARD} aria-labelledby="stock-heading">
          <h2 id="stock-heading" className="mb-4 text-xl">Running low</h2>
          {summary.low_stock.items.length === 0 ? (
            <p className="text-sm text-muted">Everything is well stocked.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {summary.low_stock.items.map((item) => (
                <li key={item.variant_id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/admin/products/${item.product_id}`} className="hover:text-accent-strong">
                    {item.product_name} <span className="text-muted">({item.size})</span>
                  </Link>
                  <span className={item.available === 0 ? "text-danger" : ""}>
                    {item.available === 0 ? "Sold out" : `${item.available} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
