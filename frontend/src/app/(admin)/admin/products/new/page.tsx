import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminCategories } from "@/features/admin/api/admin-server";
import { ProductForm } from "@/features/admin/products/ProductForm";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <div className="max-w-3xl">
      <p className="mb-4 text-sm"><Link href="/admin/products" className="text-muted hover:text-ink">&larr; All products</Link></p>
      <PageHeader title="Add a product" description="Start with the details. You will add sizes, prices and photos next." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <NewProductForm />
      </Suspense>
    </div>
  );
}

async function NewProductForm() {
  const categories = await getAdminCategories();
  return <ViewOnlyForStaff><ProductForm categories={categories} /></ViewOnlyForStaff>;
}
