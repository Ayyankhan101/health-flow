import { isSameOrigin } from "@/lib/server/auth";
import { updateClinicPhone } from "@/lib/server/clinic-settings";
import { json, readJson, requireDoctorApi } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const auth = await requireDoctorApi();
  if (!auth.ok) return auth.response;

  const body = await readJson<{ phone?: string }>(request);
  if (!body || typeof body.phone !== "string") {
    return json({ error: "A phone number is required (leave it blank to clear)." }, 400);
  }

  const result = await updateClinicPhone(auth.doctor, body.phone);
  if (!result.ok) {
    return result.error === "forbidden"
      ? json({ error: "Only the clinic admin can change this." }, 403)
      : json({ error: "Enter a number patients can dial, for example 021 111 222 333." }, 400);
  }
  return json({ ok: true, phone: result.phone });
}
