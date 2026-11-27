import { isSameOrigin } from "@/lib/server/auth";
import { signOutPatient } from "@/lib/server/patient-auth";
import { json, patientAccountsGate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gated = patientAccountsGate();
  if (gated) return gated;

  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }
  await signOutPatient();
  return json({ ok: true });
}
