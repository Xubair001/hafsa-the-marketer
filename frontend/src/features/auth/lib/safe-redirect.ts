/**
 * Only allow redirects to a path on this site. Rejects absolute URLs ("https://evil.example"),
 * protocol-relative ones ("//evil.example") and backslash tricks, which would let an attacker
 * send people to a look-alike page right after they sign in.
 */
export function safeRedirectPath(candidate: string | undefined, fallback = "/account"): string {
  if (!candidate || !candidate.startsWith("/")) return fallback;
  if (candidate.startsWith("//") || candidate.includes("\\")) return fallback;
  return candidate;
}
