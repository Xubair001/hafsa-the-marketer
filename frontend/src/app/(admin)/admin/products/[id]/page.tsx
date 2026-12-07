import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminCategories, getAdminProduct } from "@/features/admin/api/admin-server";
import { ImagesPanel } from "@/features/admin/products/ImagesPanel";
import { ProductQuickActions } from "@/features/admin/products/ProductQuickActions";
import { ProductForm } from "@/features/admin/products/ProductForm";
import { VariantsPanel } from "@/features/admin/products/VariantsPanel";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: Pick<PageProps<"/admin/products/[id]">, "params">) {
  const { id } = await params;
  const [product, categories] = await Promise.all([getAdminProduct(id), getAdminCategories()]);
  const section = "border border-line p-6";

  return (
    <div className="max-w-4xl">
      <p className="mb-4 text-sm"><Link href="/admin/products" className="text-muted hover:text-ink">&larr; All products</Link></p>
      <PageHeader
        title={product.name}
        description={product.code}
        actions={
          <span className="flex items-center gap-4">
            <StatusBadge value={product.status} label={product.status === "active" ? "Published" : undefined} />
            {product.status === "active" && (
              <Link href={`/products/${product.slug}`} className="text-xs uppercase tracking-[0.15em] text-accent-strong" target="_blank">View in shop</Link>
            )}
          </span>
        }
      />
      <div className="space-y-8">
        <section className={section} aria-labelledby="details-heading">
          <h2 id="details-heading" className="mb-5 text-2xl">Details</h2>
          <ViewOnlyForStaff><ProductForm categories={categories} product={product} /></ViewOnlyForStaff>
        </section>
        <section className={section} aria-labelledby="sizes-heading">
          <h2 id="sizes-heading" className="mb-5 text-2xl">Sizes, prices and stock</h2>
          <ViewOnlyForStaff><VariantsPanel product={product} /></ViewOnlyForStaff>
        </section>
        <section className={section} aria-labelledby="owner-heading">
          <h2 id="owner-heading" className="mb-5 text-2xl">Sales, prices and removal</h2>
          <ViewOnlyForStaff><ProductQuickActions product={product} /></ViewOnlyForStaff>
        </section>
        <section className={section} aria-labelledby="photos-heading">
          <h2 id="photos-heading" className="mb-5 text-2xl">Photos</h2>
          <ViewOnlyForStaff><ImagesPanel product={product} /></ViewOnlyForStaff>
        </section>
      </div>
    </div>
  );
}
