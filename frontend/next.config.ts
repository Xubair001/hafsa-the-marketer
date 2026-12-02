import type { NextConfig } from "next";

const backendUrl = new URL(process.env.BACKEND_URL ?? "http://localhost:8010");

const isPreview = process.env.NEXT_PUBLIC_PREVIEW === "true";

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
  // Browser calls to /api go through the website's own origin so login cookies stay first-party.
  async rewrites() {
    // The trailing slash is part of the pattern so it survives the proxy hop (Django requires it).
    return [{ source: "/api/v1/:path*/", destination: `${backendUrl.origin}/api/v1/:path*/` }];
  },
};

export default nextConfig;
