import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminProducts } from "@/features/admin/api/admin-server";
import { formatPrice } from "@/lib/format-price";

export const metadata: Metadata = { title: "Products" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "active", label: "Published" },
  { value: "draft", label: "Drafts" },
  { value: "archived", label: "Archived" },
];

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <PageHeader
        title="Products"
        description="Everything you sell. Drafts are only visible here."
        actions={<ButtonLink href="/admin/products/new">+ Add product</ButtonLink>}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ProductsTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductsTable({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const raw = await searchParams;
  const status = first(raw.status) ?? "";
  const search = first(raw.q) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const products = await getAdminProducts({ status, q: search, page });

  const tabClasses = (active: boolean) =>
    `whitespace-nowrap px-4 py-2 text-sm border ${active ? "border-ink bg-ink text-canvas" : "border-line hover:border-ink"}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <Link
              key={tab.value}
              href={`/admin/products?${new URLSearchParams({ ...(tab.value && { status: tab.value }), ...(search && { q: search }) })}`}
              className={tabClasses(status === tab.value)}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <form action="/admin/products" role="search" className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="sr-only" htmlFor="product-search">Search products</label>
          <input id="product-search" name="q" defaultValue={search} placeholder="Name or code" className="w-56 border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink" />
          <button type="submit" className="border border-ink px-4 py-2 text-xs uppercase tracking-[0.15em] hover:bg-ink hover:text-canvas">Search</button>
        </form>
      </div>

      {products.results.length === 0 ? (
        <p className="border border-line p-10 text-center text-muted">No products match.</p>
      ) : (
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line bg-surface/60 text-xs uppercase tracking-[0.15em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">From</th>
                <th className="px-4 py-3 text-right font-medium">In stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.results.map((product) => (
                <tr key={product.id} className="hover:bg-surface/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3">
                      <span className="relative block h-14 w-11 shrink-0 bg-surface">
                        {product.cover_image && <Image src={product.cover_image} alt="" fill sizes="44px" className="object-cover" />}
                      </span>
                      <span>
                        <span className="block font-medium hover:text-accent-strong">{product.name}</span>
                        <span className="text-xs text-muted">{product.code}{product.is_featured && " · Trendsetter"}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">{product.category_name}</td>
                  <td className="px-4 py-3"><StatusBadge value={product.status} label={product.status === "active" ? "Published" : undefined} /></td>
                  <td className="px-4 py-3 text-right">{product.starting_price_minor === null ? "—" : formatPrice(product.starting_price_minor)}</td>
                  <td className={`px-4 py-3 text-right ${product.available_units === 0 ? "text-danger" : ""}`}>
                    {product.variant_count === 0 ? "No sizes" : product.available_units === 0 ? "Sold out" : `${product.available_units} units`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/admin/products" query={{ status, q: search }} page={page} hasNext={products.next !== null} />
    </>
  );
}
