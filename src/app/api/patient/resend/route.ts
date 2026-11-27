import { isSameOrigin } from "@/lib/server/auth";
import { resendVerificationCode } from "@/lib/server/patient-auth";
import { clientIp, json, readJson, patientAccountsGate } from "@/lib/server/http";
import { consumePatientOtpRateLimits } from "@/lib/server/rate-limit";
import { hashWithSessionSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

/**
 * Always answers `ok`, whether or not the account exists: a resend button
 * that says "no such account" would let a caller test which e-mails are
 * registered. The rate limit is what bounds the probing.
 */
export async function POST(request: Request) {
  const gated = patientAccountsGate();
  if (gated) return gated;

  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const body = await readJson<{ email?: string }>(request);
  if (!body?.email) {
    return json({ error: "invalid_code" }, 400);
  }

  const limit = await consumePatientOtpRateLimits(
    hashWithSessionSecret(clientIp(request)),
    body.email,
  );
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  await resendVerificationCode(body.email);
  return json({ ok: true });
}
