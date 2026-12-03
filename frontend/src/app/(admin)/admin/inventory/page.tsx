import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/admin/Card";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { tabClasses } from "@/components/admin/tabs";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminStock } from "@/features/admin/api/admin-server";
import { StockQuickAdd } from "@/features/admin/inventory/StockQuickAdd";

export const metadata: Metadata = { title: "Inventory" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const TABS = [
  { value: "", label: "All sizes" },
  { value: "low", label: "Running low" },
  { value: "out", label: "Sold out" },
];

export default function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  return (
    <>
      <PageHeader title="Inventory" description="Stock for every size, scarcest first. Add new units right here." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <StockTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function StockTable({ searchParams }: Pick<PageProps<"/admin/inventory">, "searchParams">) {
  const raw = await searchParams;
  const state = first(raw.state) ?? "";
  const search = first(raw.q) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const stock = await getAdminStock({ state, q: search, page });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Filter stock" className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <Link key={tab.value} href={`/admin/inventory${tab.value || search ? "?" : ""}${[tab.value && `state=${tab.value}`, search && `q=${encodeURIComponent(search)}`].filter(Boolean).join("&")}`} className={tabClasses(state === tab.value)}>
              {tab.label}
            </Link>
          ))}
        </nav>
        <form action="/admin/inventory" role="search" className="flex gap-2">
          {state && <input type="hidden" name="state" value={state} />}
          <label className="sr-only" htmlFor="stock-search">Search stock</label>
          <input id="stock-search" name="q" defaultValue={search} placeholder="Product, code or SKU" className="w-56 rounded-lg border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink" />
          <Button type="submit" variant="outline" size="sm">Search</Button>
        </form>
      </div>

      {stock.results.length === 0 ? (
        <EmptyState>No sizes match.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-canvas">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line bg-surface/60 text-xs uppercase tracking-[0.15em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Piece</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 text-right font-medium">On hand</th>
                <th className="px-4 py-3 text-right font-medium">Reserved</th>
                <th className="px-4 py-3 text-right font-medium">Available</th>
                <th className="px-4 py-3 text-right font-medium"><span className="sr-only">Add stock</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stock.results.map((row) => (
                <tr key={row.variant_id} className="hover:bg-surface/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${row.product_id}`} className="font-medium hover:text-accent-strong">{row.product_name}</Link>
                    <span className="block text-xs text-muted">{row.product_code} &middot; {row.sku}</span>
                  </td>
                  <td className="px-4 py-3">{row.size}</td>
                  <td className="px-4 py-3 text-right">{row.on_hand}</td>
                  <td className="px-4 py-3 text-right text-muted">{row.reserved}</td>
                  <td className={`px-4 py-3 text-right font-medium ${row.available <= 0 ? "text-danger" : row.available <= row.threshold ? "text-accent-strong" : ""}`}>
                    {row.available <= 0 ? "Sold out" : row.available}
                  </td>
                  <td className="px-4 py-3"><StockQuickAdd variantId={row.variant_id} label={`${row.product_name} ${row.size}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/admin/inventory" query={{ state, q: search }} page={page} hasNext={stock.next !== null} />
    </>
  );
}
