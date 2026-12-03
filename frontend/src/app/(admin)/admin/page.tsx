import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Card, EmptyState } from "@/components/admin/Card";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatCard } from "@/components/admin/StatCard";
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
        description="How the shop is doing, and what needs you today."
        actions={<ButtonLink href="/admin/products/new">+ Add product</ButtonLink>}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}

/** Percent change from the earlier period, or null when there is nothing to compare with. */
function change(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

async function DashboardContent() {
  const summary = await getDashboard();
  const { currency, last_30_days: month } = summary;

  const attention = [
    { label: "Orders to confirm", count: summary.pending_orders, href: "/admin/orders?status=pending" },
    { label: "Exchange requests", count: summary.exchanges_waiting, href: "/admin/exchanges?status=requested" },
    { label: "Customer messages", count: summary.open_messages, href: "/admin/messages?state=open" },
    { label: "Sizes running low", count: summary.low_stock.count, href: "/admin/inventory?state=low" },
    { label: "Sizes people are waiting for", count: summary.restock_waiting, href: "/admin/restock" },
  ];
  const openTasks = attention.filter((task) => task.count > 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sales today" value={formatPrice(summary.today.revenue_minor, currency)} note={`${summary.today.orders} ${summary.today.orders === 1 ? "order" : "orders"}`} />
        <StatCard
          label="Last 30 days"
          value={formatPrice(month.revenue_minor, currency)}
          trend={change(month.revenue_minor, month.previous_revenue_minor)}
          note="vs the 30 days before"
        />
        <StatCard
          label="Orders, 30 days"
          value={String(month.orders)}
          trend={change(month.orders, month.previous_orders)}
          note={month.orders ? `avg ${formatPrice(month.average_order_minor, currency)}` : "no orders yet"}
          href="/admin/orders"
        />
        <StatCard label="Customers" value={String(summary.customers.total)} note={`${summary.customers.new_last_7_days} new this week`} href="/admin/customers" />
      </div>

      <Card title="Needs your attention" titleId="attention-heading">
        {openTasks.length === 0 ? (
          <p className="text-sm text-success">All caught up. Nothing is waiting for you.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {openTasks.map((task) => (
              <li key={task.label}>
                <Link href={task.href} className="flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3 text-sm transition-colors hover:border-ink hover:bg-surface/60">
                  <span>{task.label}</span>
                  <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-xs font-medium text-accent-strong">{task.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Sales, last 7 days" titleId="sales-heading">
          <SalesBars days={summary.sales_last_7_days} currency={currency} />
        </Card>
        <Card title="Best sellers, last 30 days" titleId="top-heading">
          {summary.top_products_30_days.length === 0 ? (
            <p className="text-sm text-muted">No sales yet.</p>
          ) : (
            <ol className="divide-y divide-line text-sm">
              {summary.top_products_30_days.map((product) => (
                <li key={product.product_code} className="flex justify-between gap-3 py-2.5">
                  <span>{product.product_name} <span className="text-muted">{product.product_code}</span></span>
                  <span className="whitespace-nowrap">{product.units} sold</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Recent orders" titleId="recent-heading" action={<Link href="/admin/orders" className="text-xs uppercase tracking-[0.15em] text-accent-strong">View all</Link>}>
          {summary.recent_orders.length === 0 ? (
            <EmptyState>No orders yet.</EmptyState>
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
        </Card>

        <Card title="Running low" titleId="stock-heading" action={<Link href="/admin/inventory?state=low" className="text-xs uppercase tracking-[0.15em] text-accent-strong">See stock</Link>}>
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
        </Card>
      </div>
    </div>
  );
}
