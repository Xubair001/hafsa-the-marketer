import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { Suspense } from "react";

import { apiGet } from "@/lib/api-client";
import { IS_PREVIEW } from "@/lib/config";

// Whatever lands here is an address nothing else answers. It is never worth indexing.
export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

type Target = { to_path: string; is_permanent: boolean };

async function findRedirect(path: string): Promise<Target | null> {
  if (IS_PREVIEW || path.length > 300) return null;
  try {
    return await apiGet<Target>("/redirects/lookup/", { path });
  } catch {
    return null; // no redirect set up for this address (or the lookup failed): it is simply missing
  }
}

export default function MissingPage({ params }: PageProps<"/[...path]">) {
  return (
    <Suspense fallback={null}>
      <Resolve params={params} />
    </Suspense>
  );
}

/** An old address the owner has redirected goes to its new home; anything else is a real 404. */
async function Resolve({ params }: Pick<PageProps<"/[...path]">, "params">): Promise<never> {
  const { path } = await params;
  const target = await findRedirect(`/${path.join("/")}`);
  if (target) {
    if (target.is_permanent) permanentRedirect(target.to_path);
    redirect(target.to_path);
  }
  notFound();
}
