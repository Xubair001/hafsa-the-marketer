import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { tabClasses } from "@/components/admin/tabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminExchanges } from "@/features/admin/api/admin-server";
import { ExchangeActions } from "@/features/admin/exchanges/ExchangeActions";
import { formatDateTime } from "@/features/admin/lib/format";

export const metadata: Metadata = { title: "Exchanges" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const TABS = [
  { value: "", label: "All" },
  { value: "requested", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Declined" },
];

export default function ExchangesPage({ searchParams }: PageProps<"/admin/exchanges">) {
  return (
    <>
      <PageHeader title="Exchanges" description="Customers asking to swap a delivered piece for another size." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ExchangesList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ExchangesList({ searchParams }: Pick<PageProps<"/admin/exchanges">, "searchParams">) {
  const raw = await searchParams;
  const status = first(raw.status) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const exchanges = await getAdminExchanges({ status, page });

  return (
    <>
      <nav aria-label="Filter exchanges" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link key={tab.value} href={tab.value ? `/admin/exchanges?status=${tab.value}` : "/admin/exchanges"} className={tabClasses(status === tab.value)}>
            {tab.label}
          </Link>
        ))}
      </nav>

      {exchanges.results.length === 0 ? (
        <p className="border border-line p-10 text-center text-muted">No exchange requests here.</p>
      ) : (
        <ul className="space-y-4">
          {exchanges.results.map((exchange) => (
            <li key={exchange.id} className="rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]" aria-label={`Exchange for ${exchange.order_number}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    <Link href={`/admin/orders/${exchange.order_id}`} className="hover:text-accent-strong">{exchange.order_number}</Link>{" "}
                    <span className="font-normal text-muted">&middot; {exchange.customer_name}</span>
                  </p>
                  <p className="text-sm">
                    {exchange.product_name}: size <strong>{exchange.current_size}</strong> to size <strong>{exchange.requested_size}</strong>
                    {exchange.quantity > 1 && <> (&times; {exchange.quantity})</>}
                  </p>
                  <p className="text-sm text-muted">{exchange.reason_label}{exchange.note && ` — ${exchange.note}`}</p>
                </div>
                <div className="text-right text-sm text-muted">
                  <StatusBadge value={exchange.status === "requested" ? "pending" : exchange.status === "rejected" ? "cancelled" : exchange.status === "completed" ? "delivered" : "confirmed"} label={exchange.status_label} />
                  <p className="mt-1">{formatDateTime(exchange.created_at)}</p>
                </div>
              </div>
              {exchange.status !== "requested" && exchange.staff_note && <p className="mt-3 text-sm text-muted">Our note: {exchange.staff_note}</p>}
              <ExchangeActions exchange={exchange} />
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/exchanges" query={{ status }} page={page} hasNext={exchanges.next !== null} />
    </>
  );
}
