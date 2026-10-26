import { isSameOrigin } from "@/lib/server/auth";
import { json, requireDoctorApi } from "@/lib/server/http";
import { completeDoctorTour } from "@/lib/server/tour";

export const dynamic = "force-dynamic";

/**
 * Marks the first-run dashboard tour as seen. Finishing and skipping both
 * land here: a tour the doctor dismissed once should not ambush them again,
 * while the header button replays it without going through this route.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const auth = await requireDoctorApi();
  if (!auth.ok) return auth.response;

  await completeDoctorTour(auth.doctor.id);
  return json({ ok: true });
}
