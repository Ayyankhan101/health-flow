import type { IceServer } from "./types";

const TIMEOUT_MS = 3_000;

/**
 * A login for Cloudflare's relay. The person who joins waits for it, hence the short
 * time. Messages never hold the key: they end up in the log.
 */
export async function cloudflareServers({
  keyId,
  token,
  seconds,
}: {
  keyId: string;
  token: string;
  seconds: number;
}): Promise<IceServer[]> {
  const response = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: seconds }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) throw new Error(`Cloudflare answered ${response.status}`);
  const payload = (await response.json().catch(() => null)) as {
    iceServers?: IceServer[];
  } | null;
  if (!Array.isArray(payload?.iceServers)) {
    throw new Error("Cloudflare's answer names no servers");
  }
  return payload.iceServers;
}
