import { cookies } from "next/headers";

import { API_PREFIX, BACKEND_URL } from "./config";

/**
 * Server-side GET that forwards the visitor's session cookie to the API.
 * Returns null when the visitor is signed out. Never cached (it is per person).
 */
export async function fetchAsVisitor<T>(path: string): Promise<T | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get("sessionid")?.value;
  if (!sessionId) return null;

  const response = await fetch(new URL(`${API_PREFIX}${path}`, BACKEND_URL), {
    headers: { Accept: "application/json", Cookie: `sessionid=${sessionId}` },
    cache: "no-store",
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`API request failed: ${path} (${response.status})`);
  return (await response.json()) as T;
}
