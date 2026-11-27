import { isSameOrigin } from "@/lib/server/auth";
import { confirmPayment } from "@/lib/server/payment";
import { json, readJson, requirePatientApi, patientAccountsGate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface Body {
  reference?: string;
}

/**
 * Settles the checkout the patient was sent to (Phase 5): the fake provider
 * approves its own references, the payment row and the audit event record
 * the outcome. Errors are stable codes like every other patient endpoint.
 */
export async function POST(request: Request) {
  const gated = patientAccountsGate();
  if (gated) return gated;

  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const auth = await requirePatientApi();
  if (!auth.ok) return auth.response;

  const body = await readJson<Body>(request);
  if (!body?.reference) {
    return json({ error: "payment_not_found" }, 400);
  }

  const result = await confirmPayment(auth.patient, { reference: body.reference });
  if (!result.ok) {
    return json({ error: result.error }, 400);
  }

  return json({ ok: true });
}
