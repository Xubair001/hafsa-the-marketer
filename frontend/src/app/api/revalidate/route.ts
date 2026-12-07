import { timingSafeEqual } from "node:crypto";

import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

/** Only tags the storefront actually assigns may be refreshed. */
const ALLOWED_TAG = /^(products|categories|banners|redirects|product:[a-z0-9-]{1,200}|reviews:[a-z0-9-]{1,200}|page:[a-z0-9-]{1,100})$/;
const MAX_TAGS = 20;

function isAuthorized(request: Request): boolean {
  const expected = process.env.REVALIDATE_SECRET;
  const provided = request.headers.get("x-revalidate-secret");
  if (!expected || !provided) return false;
  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  return expectedBytes.length === providedBytes.length && timingSafeEqual(expectedBytes, providedBytes);
}

/**
 * The API calls this after stock or catalog changes so cached pages never show stale data.
 * Body: { "tags": ["product:silk-frock"] }
 */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const tags = (body as { tags?: unknown } | null)?.tags;
  if (
    !Array.isArray(tags) ||
    tags.length === 0 ||
    tags.length > MAX_TAGS ||
    !tags.every((tag): tag is string => typeof tag === "string" && ALLOWED_TAG.test(tag))
  ) {
    return NextResponse.json({ error: "Invalid tags" }, { status: 400 });
  }

  // expire: 0 means stale content is never served: the next visit gets fresh data.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return NextResponse.json({ revalidated: tags });
}
