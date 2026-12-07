import { NextResponse, type NextRequest } from "next/server";

import { findRedirect } from "@/features/content/api/find-redirect";

/** Every address the shop itself answers. Anything else might be an old address worth redirecting. */
const KNOWN =
  /^\/(?:$|products|collections|pages|cart|checkout|orders|account|login|register|forgot-password|reset-password|search|wishlist|track-order|admin|api|_next)(?:\/|$)/;

/**
 * Sends visitors from an old address to the new one the owner set up (Admin > Redirects).
 * Known areas of the shop and files (anything with a dot) skip the lookup, so ordinary page
 * views cost nothing extra.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (KNOWN.test(pathname) || pathname.includes(".")) return NextResponse.next();

  const target = await findRedirect(pathname.replace(/\/$/, "") || "/");
  if (!target) return NextResponse.next();
  return NextResponse.redirect(new URL(target.to_path, request.url), target.is_permanent ? 308 : 307);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
