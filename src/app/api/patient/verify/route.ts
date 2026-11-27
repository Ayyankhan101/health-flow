import { isSameOrigin } from "@/lib/server/auth";
import { verifyPatientCode } from "@/lib/server/patient-auth";
import { clientIp, json, readJson, patientAccountsGate } from "@/lib/server/http";
import { consumePatientOtpRateLimits } from "@/lib/server/rate-limit";
import { hashWithSessionSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gated = patientAccountsGate();
  if (gated) return gated;

  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const body = await readJson<{ email?: string; code?: string }>(request);
  if (!body?.email || !body?.code) {
    return json({ error: "invalid_code" }, 400);
  }

  const limit = await consumePatientOtpRateLimits(
    hashWithSessionSecret(clientIp(request)),
    body.email,
  );
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const result = await verifyPatientCode(body.email, body.code);
  if (!result.ok) {
    return json({ error: result.error }, 400);
  }

  return json({ ok: true });
}
