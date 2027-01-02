/**
 * APP_ORIGIN names the address(es) the app is served from. It accepts one
 * address or a comma-separated list, so the same server can answer on more than
 * one (for example the Tailscale HTTPS name, which browsers need for microphone
 * access, and the plain HTTP address that already existed).
 *
 * The FIRST address is the canonical one: invite links and report links are
 * built from it. Any listed address passes the same-origin check on mutating
 * requests; everything else is refused.
 */

/** Parsed, normalised origins ("scheme://host[:port]"); invalid entries are skipped. */
export function allowedOrigins(configured: string | undefined): string[] {
  if (!configured) return [];
  const origins: string[] = [];
  for (const entry of configured.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const { origin } = new URL(trimmed);
      // "clinic.example:3055" parses too, with the origin "null": its scheme is missing.
      if (/^https?:/.test(origin)) origins.push(origin);
    } catch {
      // not an address: skip it
    }
  }
  return origins;
}

/** The address links are built from: the first configured one, or the fallback. */
export function canonicalOrigin(
  configured: string | undefined,
  fallback: string,
): string {
  return allowedOrigins(configured)[0] ?? fallback;
}

/** True when `origin` (a request's Origin header) is one of the configured addresses. */
export function originAllowed(origin: string, configured: string): boolean {
  let requested: string;
  try {
    requested = new URL(origin).origin;
  } catch {
    return false;
  }
  return allowedOrigins(configured).includes(requested);
}

/**
 * APP_ORIGIN plus the addresses Vercel says this deployment answers on, so
 * sign-in works on a preview or production URL without configuring each one.
 */
export function trustedOrigins(env: Record<string, string | undefined>): string {
  const vercel = [env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_BRANCH_URL, env.VERCEL_URL]
    .filter(Boolean)
    .map((host) => `https://${host}`);
  return [env.APP_ORIGIN, ...vercel].filter(Boolean).join(",");
}
