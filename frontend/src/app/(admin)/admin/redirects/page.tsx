import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminRedirects } from "@/features/admin/api/admin-server";
import { RedirectForm } from "@/features/admin/redirects/RedirectForm";
import { RemoveRedirect } from "@/features/admin/redirects/RemoveRedirect";

export const metadata: Metadata = { title: "Redirects" };

const CARD = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function RedirectsPage({ searchParams }: PageProps<"/admin/redirects">) {
  return (
    <>
      <PageHeader title="Redirects" description="Send an old address to a new one so shared links and search results keep working. Renaming a product adds one for you." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <RedirectsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RedirectsContent({ searchParams }: Pick<PageProps<"/admin/redirects">, "searchParams">) {
  const page = Math.max(Number(first((await searchParams).page)) || 1, 1);
  const redirects = await getAdminRedirects({ page });
  return (
    <div className="space-y-8">
      <details className={CARD}>
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add a redirect</summary>
        <div className="mt-5"><ViewOnlyForStaff><RedirectForm /></ViewOnlyForStaff></div>
      </details>
      {redirects.results.length === 0 ? (
        <p className="py-10 text-center text-muted">No redirects yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-canvas text-sm">
          {redirects.results.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="break-all"><span className="font-medium">{item.from_path}</span> <span className="text-muted">&rarr; {item.to_path}</span></span>
              <ViewOnlyForStaff><RemoveRedirect id={item.id} from={item.from_path} /></ViewOnlyForStaff>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/redirects" query={{}} page={page} hasNext={Boolean(redirects.next)} />
    </div>
  );
}
