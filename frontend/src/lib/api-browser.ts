/**
 * Browser-side calls to the Django API through the site's own origin (/api/v1 is proxied),
 * so session cookies stay first-party. Handles Django's CSRF protection for writes.
 */

import { API_PREFIX } from "./config";

export type ApiErrorBody = {
  error: { code: string; message: string; details: Record<string, string[]> | null };
};

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly fieldErrors: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function readCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`))
    ?.split("=")[1];
}

async function ensureCsrfToken(): Promise<string> {
  const existing = readCookie("csrftoken");
  if (existing) return existing;
  await fetch(`${API_PREFIX}/auth/csrf/`, { credentials: "same-origin" });
  const token = readCookie("csrftoken");
  if (!token) throw new Error("Could not start a secure session. Please refresh and try again.");
  return token;
}

async function toRequestError(response: Response): Promise<ApiRequestError> {
  let body: ApiErrorBody | null = null;
  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    // Non-JSON error (for example a gateway page): fall through to the generic message.
  }
  return new ApiRequestError(
    body?.error.message ?? "Something went wrong. Please try again.",
    response.status,
    body?.error.code ?? "unknown_error",
    body?.error.details ?? {},
  );
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Calls the API from the browser. Writes carry Django's CSRF token. Resolves with the parsed body. */
export async function apiRequest<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRFToken"] = await ensureCsrfToken();

  const response = await fetch(`${API_PREFIX}${path}`, {
    method,
    credentials: "same-origin",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    // A tap on a heart or "add to bag" must still complete if the person leaves the page right away.
    keepalive: method !== "GET",
  });
  if (!response.ok) throw await toRequestError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const apiGet = <T>(path: string) => apiRequest<T>("GET", path);
export const apiPost = <T>(path: string, body?: unknown) => apiRequest<T>("POST", path, body);
export const apiPatch = <T>(path: string, body?: unknown) => apiRequest<T>("PATCH", path, body);
export const apiDelete = <T>(path: string) => apiRequest<T>("DELETE", path);

/** Uploads files (multipart). The browser sets the multipart boundary itself, so no Content-Type. */
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(`${API_PREFIX}${path}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { Accept: "application/json", "X-CSRFToken": await ensureCsrfToken() },
    body: form,
  });
  if (!response.ok) throw await toRequestError(response);
  return (await response.json()) as T;
}

/** The CSRF header for a write made with a hand-built fetch (for example a multipart PATCH). */
export async function ensureCsrfHeaders(): Promise<Record<string, string>> {
  return { "X-CSRFToken": await ensureCsrfToken() };
}

/** Throws the standard ApiRequestError when a hand-built fetch came back with an error. */
export async function throwIfFailed(response: Response): Promise<void> {
  if (!response.ok) throw await toRequestError(response);
}
