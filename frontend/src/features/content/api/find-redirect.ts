import { BACKEND_URL, API_PREFIX, IS_PREVIEW } from "@/lib/config";

export type RedirectTarget = { to_path: string; is_permanent: boolean };

/**
 * Where an old address should go, if the owner (or a renamed product) set one up. Never cached,
 * and quick to give up: this runs only for addresses that would otherwise be "not found".
 */
export async function findRedirect(path: string): Promise<RedirectTarget | null> {
  if (IS_PREVIEW || path.length > 300) return null;
  try {
    const url = new URL(`${API_PREFIX}/redirects/lookup/`, BACKEND_URL);
    url.searchParams.set("path", path);
    const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(1500) });
    return response.ok ? ((await response.json()) as RedirectTarget) : null;
  } catch {
    return null;
  }
}
