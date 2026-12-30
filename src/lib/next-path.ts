/** A base to resolve against: an address that stays on it is an address on this site. */
const SITE = "http://site.invalid";
const MAX_LENGTH = 500;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/**
 * The page to return to after signing in, kept only when it is a path on this site. It
 * comes from the address bar, so anything else, an address that leaves the site above all,
 * is dropped: a person who just typed their password must not be sent somewhere else.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_LENGTH) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }
  if (CONTROL_CHARACTERS.test(value)) return null;
  try {
    return new URL(value, SITE).origin === SITE ? value : null;
  } catch {
    return null;
  }
}

/** The sign-in (or registration or code) address, with the page to come back to when it is safe. */
export function signInPath(next?: unknown, page = "/signin"): string {
  const safe = safeNext(next);
  return safe ? `${page}?next=${encodeURIComponent(safe)}` : page;
}
