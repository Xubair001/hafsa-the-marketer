import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminEditablePages } from "@/features/admin/api/admin-server";

export const metadata: Metadata = { title: "Pages" };

export default function PagesAdminPage() {
  return (
    <>
      <PageHeader title="Pages" description="About, shipping, exchange, privacy and terms. Rewrite them in your own words." />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <PagesList />
      </Suspense>
    </>
  );
}

async function PagesList() {
  const pages = await getAdminEditablePages();
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-canvas">
      {pages.map((page) => (
        <li key={page.slug}>
          <Link href={`/admin/pages/${page.slug}`} className="flex items-center justify-between gap-4 p-4 text-sm hover:bg-surface/40">
            <span className="font-medium">{page.default_title}</span>
            <span className="flex items-center gap-4">
              <StatusBadge value={page.customised ? "active" : "archived"} label={page.customised ? "Your wording" : "Original wording"} />
              <span className="text-xs uppercase tracking-[0.15em] text-accent-strong">Edit</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
