import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminAudit } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";

export const metadata: Metadata = { title: "Activity" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <>
      <PageHeader title="Activity" description="A record of every change made in this area: who did what, and when." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ActivityContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ActivityContent({ searchParams }: Pick<PageProps<"/admin/activity">, "searchParams">) {
  const params = await searchParams;
  const page = Math.max(Number(first(params.page)) || 1, 1);
  const actor = first(params.actor);
  const entries = await getAdminAudit({ page, actor });

  return (
    <div className="space-y-4">
      <form className="flex gap-2" role="search" aria-label="Filter activity">
        <label htmlFor="actor-filter" className="sr-only">Filter by person</label>
        <input id="actor-filter" name="actor" defaultValue={actor} placeholder="Filter by email" className="w-64 border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink" />
        <button type="submit" className="border border-ink px-4 py-2 text-xs uppercase tracking-[0.15em] hover:bg-ink hover:text-canvas">Filter</button>
      </form>
      {entries.results.length === 0 ? (
        <p className="py-10 text-center text-muted">Nothing recorded yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-canvas text-sm">
          {entries.results.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 p-4">
              <span><span className="font-medium">{entry.summary}</span> <span className="text-muted">by {entry.actor_email}</span></span>
              <span className="text-xs text-muted">{formatDateTime(entry.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/activity" query={{ actor }} page={page} hasNext={Boolean(entries.next)} />
    </div>
  );
}
