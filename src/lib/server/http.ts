import { NextResponse } from "next/server";
import { originAllowed, trustedOrigins } from "@/lib/origin";

export const NO_STORE = {
  "cache-control": "no-store, max-age=0",
  "x-robots-tag": "noindex",
} as const;

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

/** A stored file, shown by the browser itself. Nothing on the way may keep a copy. */
export function fileResponse(file: { name: string; contentType: string; bytes: Buffer }) {
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      ...NO_STORE,
      "cross-origin-resource-policy": "same-origin",
      "content-type": file.contentType,
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    },
  });
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function userAgent(request: Request): string {
  return request.headers.get("user-agent") ?? "unknown";
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Cross-site requests are refused on writes. A missing Origin is allowed (the
 * cookie is SameSite=Lax); an unset APP_ORIGIN is only tolerated outside
 * production.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const configured = trustedOrigins(process.env);
  if (!configured) return process.env.NODE_ENV !== "production";
  return originAllowed(origin, configured);
}

type CookieEnv = Partial<Record<"NODE_ENV" | "COOKIE_SECURE", string>>;

export function sessionCookieSecure(env: CookieEnv): boolean {
  if (env.COOKIE_SECURE === "1") return true;
  return env.NODE_ENV === "production" && env.COOKIE_SECURE !== "0";
}

export function sessionCookieName(env: CookieEnv): string {
  return sessionCookieSecure(env) ? "__Host-hf_session" : "hf_session";
}
