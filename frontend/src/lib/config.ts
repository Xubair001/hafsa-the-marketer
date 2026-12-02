/** Central place for environment-derived settings. */

export const SITE_NAME = "Hafsa - The Marketer";
export const SITE_TAGLINE = "Pakistani fashion, thoughtfully made";

/** The public address of the website, used for canonical links, the sitemap and sharing previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3010").replace(/\/$/, "");

/** Backend base URL for server-side requests (never exposed to the browser). */
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8010";

export const API_PREFIX = "/api/v1";
