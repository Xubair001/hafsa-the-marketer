import type { NextConfig } from "next";

const backendUrl = new URL(process.env.BACKEND_URL ?? "http://localhost:8010");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Django API URLs end with a slash. Without this, Next redirects /api/v1/x/ to /api/v1/x
  // and Django redirects it back, which loops forever.
  skipTrailingSlashRedirect: true,
  images: {
    // The local API runs on localhost; Next blocks private IPs unless told otherwise.
    // Development only: production images come from a public CDN hostname.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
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
