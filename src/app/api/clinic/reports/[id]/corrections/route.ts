import { isSameOrigin } from "@/lib/server/auth";
import { json, readJson, requireDoctorApi } from "@/lib/server/http";
import { correctReportItem } from "@/lib/server/reports";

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

  await context.params;
  const body = await readJson<{ itemId?: string; value?: string; reason?: string }>(request);
  if (!body?.itemId || typeof body.value !== "string" || typeof body.reason !== "string") {
    return json({ error: "itemId, value and reason are required." }, 400);
  }

  const result = await correctReportItem(auth.doctor, body.itemId, body.value, body.reason);
  if (!result.ok) return json({ error: result.error }, 400);
  return json({ ok: true });
}
