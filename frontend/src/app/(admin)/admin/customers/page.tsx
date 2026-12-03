import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/admin/Card";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminCustomers } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Customers" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  return (
    <>
      <PageHeader title="Customers" description="Everyone who has ordered, with or without an account." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CustomersTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CustomersTable({ searchParams }: Pick<PageProps<"/admin/customers">, "searchParams">) {
  const raw = await searchParams;
  const search = first(raw.q) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const customers = await getAdminCustomers({ q: search, page });

  return (
    <>
      <form action="/admin/customers" role="search" className="mb-6 flex gap-2">
        <label className="sr-only" htmlFor="customer-search">Search customers</label>
        <input id="customer-search" name="q" defaultValue={search} placeholder="Name, email or phone" className="w-full max-w-sm rounded-lg border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink" />
        <Button type="submit" variant="outline" size="sm">Search</Button>
      </form>

      {customers.results.length === 0 ? (
        <EmptyState>No customers match.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-canvas">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line bg-surface/60 text-xs uppercase tracking-[0.15em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 text-right font-medium">Orders</th>
                <th className="px-4 py-3 text-right font-medium">Spent</th>
                <th className="px-4 py-3 font-medium">Last order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.results.map((customer) => (
                <tr key={customer.email} className="hover:bg-surface/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders?q=${encodeURIComponent(customer.email)}`} className="font-medium hover:text-accent-strong">{customer.name}</Link>{" "}
                    <StatusBadge value={customer.has_account ? "active" : "archived"} label={customer.has_account ? "Account" : "Guest"} />
                    <span className="block text-xs text-muted">{customer.email}</span>
                  </td>
                  <td className="px-4 py-3">{customer.phone_number}</td>
                  <td className="px-4 py-3 text-right">{customer.orders}</td>
                  <td className="px-4 py-3 text-right">{formatPrice(customer.spent_minor ?? 0, "PKR")}</td>
                  <td className="px-4 py-3 text-muted">{formatDateTime(customer.last_order_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/admin/customers" query={{ q: search }} page={page} hasNext={customers.next !== null} />
    </>
  );
}
