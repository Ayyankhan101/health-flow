import { isSameOrigin } from "@/lib/server/auth";
import { signInPatient } from "@/lib/server/patient-auth";
import { clientIp, json, readJson, patientAccountsGate } from "@/lib/server/http";
import { consumePatientLoginRateLimits } from "@/lib/server/rate-limit";
import { hashWithSessionSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gated = patientAccountsGate();
  if (gated) return gated;

  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const body = await readJson<{ email?: string; password?: string }>(request);
  if (!body?.email || !body?.password) {
    return json({ error: "invalid_credentials" }, 400);
  }

  const limit = await consumePatientLoginRateLimits(
    hashWithSessionSecret(clientIp(request)),
    body.email,
  );
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const result = await signInPatient(body.email, body.password);
  if (!result.ok) {
    return json({ error: result.error }, 401);
  }

  return json({ ok: true });
}
