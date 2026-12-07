import type { Metadata } from "next";
import { ViewOnlyForStaff } from "@/components/admin/RoleGate";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminPageContent } from "@/features/admin/api/admin-server";
import { PageEditor } from "@/features/admin/pages/PageEditor";
import { blocksToBody } from "@/features/content/parse-body";
import { findContentPage } from "@/features/content/pages";

export const metadata: Metadata = { title: "Edit page" };

export default function EditPage({ params }: PageProps<"/admin/pages/[slug]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <EditContent params={params} />
    </Suspense>
  );
}

async function EditContent({ params }: Pick<PageProps<"/admin/pages/[slug]">, "params">) {
  const { slug } = await params;
  const builtIn = findContentPage(slug);
  if (!builtIn || builtIn.kind) notFound();
  const saved = await getAdminPageContent(slug);

  return (
    <>
      <p className="mb-4 text-sm"><Link href="/admin/pages" className="text-muted hover:text-ink">&larr; All pages</Link></p>
      <PageHeader title={builtIn.title} description={saved ? "Showing your wording on the website." : "Showing the original wording. Edit it below to make it yours."} />
      <ViewOnlyForStaff>
        <PageEditor
          slug={slug}
          title={saved?.title ?? builtIn.title}
          description={saved?.description ?? builtIn.description}
          body={saved?.body ?? blocksToBody(builtIn.blocks)}
          customised={Boolean(saved)}
        />
      </ViewOnlyForStaff>
    </>
  );
}
