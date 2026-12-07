import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminCategories } from "@/features/admin/api/admin-server";
import { CategoryForm } from "@/features/admin/categories/CategoryForm";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader title="Categories" description="How your collection is organised in the shop menu." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CategoriesContent />
      </Suspense>
    </>
  );
}

async function CategoriesContent() {
  const categories = await getAdminCategories();

  return (
    <div className="space-y-8">
      <details className="rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]">
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add a category</summary>
        <div className="mt-5"><ViewOnlyForStaff><CategoryForm categories={categories} /></ViewOnlyForStaff></div>
      </details>

      <ul className="divide-y divide-line border border-line">
        {categories.map((category) => (
          <li key={category.id} className="p-5">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">{category.name}</span>
                  {category.parent_name && <span className="text-muted"> in {category.parent_name}</span>}
                </span>
                <span className="flex items-center gap-4 text-muted">
                  {category.product_count} {category.product_count === 1 ? "product" : "products"}
                  <StatusBadge value={category.is_active ? "active" : "draft"} label={category.is_active ? "Visible" : "Hidden"} />
                  <span className="text-xs uppercase tracking-[0.15em] text-accent-strong">Edit</span>
                </span>
              </summary>
              <div className="mt-5 border-t border-line pt-5"><ViewOnlyForStaff><CategoryForm categories={categories} category={category} /></ViewOnlyForStaff></div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
