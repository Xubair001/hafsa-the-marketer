import type { Metadata } from "next";
import { ManagerOnly } from "@/components/admin/RoleGate";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { tabClasses } from "@/components/admin/tabs";
import { Pagination } from "@/components/admin/Pagination";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminCategories, getAdminProducts } from "@/features/admin/api/admin-server";
import { ProductsTable } from "@/features/admin/products/ProductsTable";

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
        actions={<ManagerOnly><ButtonLink href="/admin/products/new">+ Add product</ButtonLink></ManagerOnly>}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ProductsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductsList({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const raw = await searchParams;
  const status = first(raw.status) ?? "";
  const search = first(raw.q) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const [products, categories] = await Promise.all([getAdminProducts({ status, q: search, page }), getAdminCategories()]);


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
          <Button type="submit" variant="outline" size="sm">Search</Button>
        </form>
      </div>

      {products.results.length === 0 ? (
        <p className="border border-line p-10 text-center text-muted">No products match.</p>
      ) : (
        <ProductsTable products={products.results} categories={categories} />
      )}
      <Pagination basePath="/admin/products" query={{ status, q: search }} page={page} hasNext={products.next !== null} />
    </>
  );
}
