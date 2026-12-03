import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminStockDemand } from "@/features/admin/api/admin-server";

export const metadata: Metadata = { title: "Restock demand" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function RestockPage({ searchParams }: PageProps<"/admin/restock">) {
  return (
    <>
      <PageHeader title="Restock demand" description="Sold-out sizes that shoppers asked to be told about, most wanted first. They are emailed automatically when you add stock." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <DemandTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DemandTable({ searchParams }: Pick<PageProps<"/admin/restock">, "searchParams">) {
  const page = Math.max(Number(first((await searchParams).page)) || 1, 1);
  const demand = await getAdminStockDemand({ page });

  if (demand.results.length === 0) {
    return <p className="border border-line p-10 text-center text-muted">Nobody is waiting for a sold-out size right now.</p>;
  }
  return (
    <>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-[0.15em] text-muted">
          <tr><th className="pb-2 font-medium">Piece</th><th className="pb-2 font-medium">Size</th><th className="pb-2 text-right font-medium">Waiting</th></tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {demand.results.map((row) => (
            <tr key={row.variant_id}>
              <td className="py-3">{row.product_name}<span className="block text-xs text-muted">{row.product_code}</span></td>
              <td className="py-3">{row.size}</td>
              <td className="py-3 text-right font-medium">{row.waiting}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination basePath="/admin/restock" query={{}} page={page} hasNext={demand.next !== null} />
    </>
  );
}
