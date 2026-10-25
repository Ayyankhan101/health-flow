import { isSameOrigin } from "@/lib/server/auth";
import { json, readJson, requireDoctorApi } from "@/lib/server/http";
import { createAppointment } from "@/lib/server/reports";
import { isTemplateId } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

interface Body {
  patientName?: string;
  phone?: string;
  scheduledFor?: string;
  templateId?: string;
  locale?: string;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const auth = await requireDoctorApi();
  if (!auth.ok) return auth.response;

  const body = await readJson<Body>(request);
  if (!body?.patientName || !body.scheduledFor || !body.templateId) {
    return json({ error: "Patient, time and template are required." }, 400);
  }
  if (!isTemplateId(body.templateId)) {
    return json({ error: "Unknown interview template." }, 400);
  }

  const result = await createAppointment(auth.doctor, {
    patientName: body.patientName,
    phone: body.phone,
    scheduledFor: body.scheduledFor,
    templateId: body.templateId,
    locale: body.locale ?? "en",
  });

  if (!result.ok) return json({ error: result.error }, 400);
  return json(result);
}
