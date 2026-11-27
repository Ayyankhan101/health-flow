import { isSameOrigin } from "@/lib/server/auth";
import { bookAppointment } from "@/lib/server/booking";
import { json, readJson, requirePatientApi, patientAccountsGate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface Body {
  doctorId?: string;
  scheduledFor?: string;
}

/**
 * Patient booking (Phase 3). Errors are stable codes like every other patient
 * endpoint; the client turns them into localized copy (bookingErrorCopy).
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
  if (!body?.doctorId) {
    return json({ error: "doctor_unavailable" }, 400);
  }
  if (!body.scheduledFor) {
    return json({ error: "invalid_time" }, 400);
  }

  const result = await bookAppointment(auth.patient, {
    doctorId: body.doctorId,
    scheduledFor: body.scheduledFor,
  });
  if (!result.ok) {
    return json({ error: result.error }, 400);
  }

  return json({ ok: true, appointmentId: result.appointmentId });
}
