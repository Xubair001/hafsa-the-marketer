import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminOrders } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { ORDER_STATUSES } from "@/features/admin/types";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Orders" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <>
      <PageHeader title="Orders" description="Confirm, pack and ship what customers have ordered." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <OrdersTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OrdersTable({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  const raw = await searchParams;
  const status = first(raw.status) ?? "";
  const search = first(raw.q) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const orders = await getAdminOrders({ status, q: search, page });

  const tabClasses = (active: boolean) =>
    `whitespace-nowrap px-4 py-2 text-sm border ${active ? "border-ink bg-ink text-canvas" : "border-line hover:border-ink"}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          <Link href={search ? `/admin/orders?q=${encodeURIComponent(search)}` : "/admin/orders"} className={tabClasses(!status)}>All</Link>
          {ORDER_STATUSES.map((option) => (
            <Link
              key={option.value}
              href={`/admin/orders?status=${option.value}${search ? `&q=${encodeURIComponent(search)}` : ""}`}
              className={tabClasses(status === option.value)}
            >
              {option.label}
            </Link>
          ))}
        </nav>
        <form action="/admin/orders" role="search" className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="sr-only" htmlFor="order-search">Search orders</label>
          <input
            id="order-search"
            name="q"
            defaultValue={search}
            placeholder="Order no., name, phone, email"
            className="w-64 border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink"
          />
          <button type="submit" className="border border-ink px-4 py-2 text-xs uppercase tracking-[0.15em] hover:bg-ink hover:text-canvas">Search</button>
        </form>
      </div>

      {orders.results.length === 0 ? (
        <p className="border border-line p-10 text-center text-muted">No orders match.</p>
      ) : (
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line bg-surface/60 text-xs uppercase tracking-[0.15em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.results.map((order) => (
                <tr key={order.id} className="hover:bg-surface/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${order.id}`} className="font-medium hover:text-accent-strong">{order.number}</Link>
                    <span className="block text-xs text-muted">{order.item_count} {order.item_count === 1 ? "item" : "items"}</span>
                  </td>
                  <td className="px-4 py-3">{order.recipient_name}<span className="block text-xs text-muted">{order.city}</span></td>
                  <td className="px-4 py-3"><StatusBadge value={order.status} label={order.status_label} /></td>
                  <td className="px-4 py-3">{order.payment_method_label}<span className="block"><StatusBadge value={order.payment_status} /></span></td>
                  <td className="px-4 py-3 text-right">{formatPrice(order.total_minor, order.currency)}</td>
                  <td className="px-4 py-3 text-muted">{formatDateTime(order.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/admin/orders" query={{ status, q: search }} page={page} hasNext={orders.next !== null} />
    </>
  );
}
