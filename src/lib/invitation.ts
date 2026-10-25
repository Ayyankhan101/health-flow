/**
 * Pull an invitation token out of whatever the patient pasted: either the
 * bare token or the whole link the clinic sent. Returns null when the input
 * cannot be a token — this is a convenience for the entry form only; the
 * server remains the sole validator of an invitation (ADR 0003).
 */
export function extractInvitationToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const path = trimmed.split(/[?#]/)[0]!.replace(/\/+$/, "");
  const fromLink = /\/i\/([A-Za-z0-9_-]+)$/.exec(path)?.[1];
  const candidate = fromLink ?? trimmed;

  if (!/^[A-Za-z0-9_-]{20,}$/.test(candidate)) return null;
  return candidate;
}
