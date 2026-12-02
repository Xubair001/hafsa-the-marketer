/** Central place for environment-derived settings. */

export const SITE_NAME = "Hafsa - The Marketer";
export const SITE_TAGLINE = "Pakistani fashion, thoughtfully made";

/** The public address of the website, used for canonical links, the sitemap and sharing previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3010").replace(/\/$/, "");

/** Backend base URL for server-side requests (never exposed to the browser). */
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8010";

export const API_PREFIX = "/api/v1";

/**
 * Preview mode: a frozen, read-only copy of the shop that can sit on plain static hosting (GitHub Pages).
 * Browsing works; anything that needs the live API (bag, checkout, accounts, search, filters) is switched off.
 */
export const IS_PREVIEW = process.env.NEXT_PUBLIC_PREVIEW === "true";

/** Where the site is mounted (a project page on GitHub Pages lives under /repository-name). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
