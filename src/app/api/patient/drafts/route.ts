import { isSameOrigin } from "@/lib/server/auth";
import { openDraft } from "@/lib/server/draft";
import { json, readJson, requirePatientApi, patientAccountsGate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface Body {
  appointmentId?: string;
  templateId?: string;
  locale?: string;
}

/**
 * Opens the AI draft (Phase 4): creates the interview session on first use
 * and returns the invitation path, which the client navigates to. Errors are
 * stable codes; the client turns them into localized copy (draftErrorCopy).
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
  if (!body.templateId) {
    return json({ error: "invalid_template" }, 400);
  }

  const result = await openDraft(auth.patient, {
    appointmentId: body.appointmentId,
    templateId: body.templateId,
    locale: body.locale ?? "en",
  });
  if (!result.ok) {
    return json({ error: result.error }, 400);
  }

  return json({ ok: true, path: `/i/${result.token}` });
}
