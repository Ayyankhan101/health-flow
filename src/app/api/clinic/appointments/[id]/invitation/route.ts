import { isSameOrigin } from "@/lib/server/auth";
import { json, requireDoctorApi } from "@/lib/server/http";
import { reissueInvitation } from "@/lib/server/reports";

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
  const result = await reissueInvitation(auth.doctor, id);
  if (!result.ok) return json({ error: result.error }, 400);
  return json(result);
}
