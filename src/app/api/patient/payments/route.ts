import { isSameOrigin } from "@/lib/server/auth";
import { startPayment } from "@/lib/server/payment";
import { json, readJson, requirePatientApi, patientAccountsGate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface Body {
  appointmentId?: string;
}

/**
 * Opens the checkout for a ready draft (Phase 5) and returns its path, which
 * the client navigates to. Errors are stable codes; the client turns them
 * into localized copy (paymentErrorCopy).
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
  if (!body?.appointmentId) {
    return json({ error: "appointment_not_found" }, 400);
  }

  const result = await startPayment(auth.patient, { appointmentId: body.appointmentId });
  if (!result.ok) {
    return json({ error: result.error }, 400);
  }

  return json({ ok: true, path: result.path });
}
