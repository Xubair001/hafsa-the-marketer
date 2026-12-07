import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/config";

/**
 * Tells search engines what to leave alone. Private pages are listed here; filtered and
 * sorted pages are handled by their own "noindex" tags so crawlers can still follow their links.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/cart", "/checkout", "/account", "/orders/", "/wishlist", "/search", "/login", "/register", "/forgot-password", "/reset-password"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
