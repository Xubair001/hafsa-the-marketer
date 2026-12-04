import { cacheLife, cacheTag } from "next/cache";

import { apiGet } from "@/lib/api-client";
import { IS_PREVIEW } from "@/lib/config";

export type PageOverride = { slug: string; title: string; description: string; body: string };

/** The owner's own wording for a page, or null when the built-in text should be shown. */
export async function getPageOverride(slug: string): Promise<PageOverride | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`page:${slug}`);

  if (IS_PREVIEW) return null;
  try {
    return await apiGet<PageOverride>(`/site-pages/${slug}/`);
  } catch {
    return null;
  }
}
