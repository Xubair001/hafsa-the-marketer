/** Central place for environment-derived settings. */

export const SITE_NAME = "Hafsa - The Marketer";
export const SITE_TAGLINE = "Pakistani fashion, thoughtfully made";

/** Backend base URL for server-side requests (never exposed to the browser). */
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8010";

export const API_PREFIX = "/api/v1";
