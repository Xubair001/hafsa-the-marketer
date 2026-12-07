import type { NextConfig } from "next";

const backendUrl = new URL(process.env.BACKEND_URL ?? "http://localhost:8010");

const isPreview = process.env.NEXT_PUBLIC_PREVIEW === "true";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy: the browser only loads scripts, styles, images and connections from places
 * we name. Next writes small inline scripts into every page, so scripts allow 'unsafe-inline' (a
 * per-request nonce would make every page dynamic and slow). Analytics hosts are added only when an
 * analytics id is set. A payment gateway will need its own hosts added here when one is chosen.
 */
function contentSecurityPolicy(): string {
  const analytics = [
    ...(process.env.NEXT_PUBLIC_GA_ID ? ["https://www.googletagmanager.com", "https://*.google-analytics.com"] : []),
    ...(process.env.NEXT_PUBLIC_META_PIXEL_ID ? ["https://connect.facebook.net", "https://www.facebook.com"] : []),
  ];
  const media = [backendUrl.origin];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : []), ...analytics],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...media, ...analytics],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(isDev ? ["ws:", "http://localhost:*"] : []), ...analytics],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "object-src": ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!isDev && !isPreview) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

const nextConfig: NextConfig = {
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // Django API URLs end with a slash. Without this, Next redirects /api/v1/x/ to /api/v1/x
  // and Django redirects it back, which loops forever.
  skipTrailingSlashRedirect: true,
  images: {
    // Static hosting has no image optimiser; the preview serves the stored photos as they are.
    unoptimized: isPreview,
    // The local API runs on localhost; Next blocks private IPs unless told otherwise.
    // Development, and CI test runs of the production build (ALLOW_LOCAL_IMAGES): never real production,
    // where images come from a public CDN hostname.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_IMAGES === "true",
    remotePatterns: [
      {
        protocol: backendUrl.protocol.replace(":", "") as "http" | "https",
        hostname: backendUrl.hostname,
        port: backendUrl.port,
        pathname: "/media/**",
      },
    ],
  },
  // Standard hardening for every page: no MIME guessing, no framing by other sites, minimal referrer,
  // and no access to camera, microphone or location. HSTS only where the site is served over HTTPS.
  async headers() {
    const security = [
      { key: "Content-Security-Policy", value: contentSecurityPolicy() },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
      ...(process.env.NODE_ENV === "production" && !isPreview
        ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
        : []),
    ];
    return [{ source: "/:path*", headers: security }];
  },
  // Browser calls to /api go through the website's own origin so login cookies stay first-party.
  async rewrites() {
    // The trailing slash is part of the pattern so it survives the proxy hop (Django requires it).
    return [{ source: "/api/v1/:path*/", destination: `${backendUrl.origin}/api/v1/:path*/` }];
  },
};

export default nextConfig;
