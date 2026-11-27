import { isSameOrigin } from "@/lib/server/auth";
import { signInPatient, signUpPatient } from "@/lib/server/patient-auth";
import { clientIp, json, readJson, patientAccountsGate } from "@/lib/server/http";
import { consumePatientOtpRateLimits } from "@/lib/server/rate-limit";
import { hashWithSessionSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

/**
 * Creates the account and sends the first verification code. The code is
 * handed only to the notifier — never into this response — so the client can
 * only learn it from the e-mail.
 */
export async function POST(request: Request) {
  const gated = patientAccountsGate();
  if (gated) return gated;

  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const body = await readJson<{ name?: string; email?: string; password?: string }>(
    request,
  );
  if (!body?.email || !body?.password || !body?.name) {
    return json({ error: "name_required" }, 400);
  }

  const limit = await consumePatientOtpRateLimits(
    hashWithSessionSecret(clientIp(request)),
    body.email,
  );
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const result = await signUpPatient({
    email: body.email,
    password: body.password,
    displayName: body.name,
  });
  if (!result.ok) {
    // `email_taken` is deliberately explicit here: signup is the one place the
    // user needs to know to sign in instead. Login never distinguishes.
    return json({ error: result.error }, result.error === "email_taken" ? 409 : 400);
  }

  // Verification skipped (PATIENT_EMAIL_VERIFICATION=off): the account is
  // already verified, so sign the patient in rather than ask for a code that
  // was never sent.
  if (result.verified) {
    const signedIn = await signInPatient(body.email, body.password);
    if (!signedIn.ok) {
      return json({ error: signedIn.error }, 400);
    }
    return json({ ok: true, verified: true });
  }

  return json({ ok: true, verified: false });
}
