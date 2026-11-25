import { isSameOrigin } from "@/lib/server/auth";
import { json, readJson, requireDoctorApi } from "@/lib/server/http";
import { setMeetingOpen, setMeetingUrl } from "@/lib/server/meeting";

export const dynamic = "force-dynamic";

interface Body {
  url?: string;
  /** true: give the patient the go-ahead to join; false: withdraw it. */
  open?: boolean;
}

/**
 * The doctor attaches the clinic's external meeting room to an appointment
 * (Phase 6). Errors are stable codes; the form maps them to English copy.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const auth = await requireDoctorApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await readJson<Body>(request);
  const result =
    typeof body?.open === "boolean"
      ? await setMeetingOpen(auth.doctor, { appointmentId: id, open: body.open })
      : await setMeetingUrl(auth.doctor, { appointmentId: id, url: body?.url ?? "" });
  if (!result.ok) {
    return json({ error: result.error }, 400);
  }

  return json({ ok: true });
}
