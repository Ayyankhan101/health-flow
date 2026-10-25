import { isSameOrigin } from "@/lib/server/auth";
import { json, requireDoctorApi } from "@/lib/server/http";
import { reviewReport } from "@/lib/server/reports";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const auth = await requireDoctorApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await reviewReport(auth.doctor, id);
  if (!result.ok) return json({ error: "Report not found." }, 404);
  return json({ ok: true });
}
