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

/** POST JSON to the API. Resolves with the parsed body (or undefined for 204). */
export async function apiPost<T>(path: string, body?: unknown): Promise<T | undefined> {
  const csrfToken = await ensureCsrfToken();
  const response = await fetch(`${API_PREFIX}${path}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw await toRequestError(response);
  return response.status === 204 ? undefined : ((await response.json()) as T);
}
