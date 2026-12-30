import { decideDoctor, readDoctorDocument, setPatientActive } from "@/lib/server/admin";
import { body, text, userRoute } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
import { NO_STORE } from "@/lib/server/http";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ resource: string; id: string }> };

/** A doctor's verification document, opened by an administrator. */
export async function GET(request: Request, context: Context) {
  const { resource, id } = await context.params;
  return userRoute(request, ["admin"], async (user) => {
    if (resource !== "documents") throw new AppError("not_found", 404);
    const file = await readDoctorDocument(user.id, id);
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        ...NO_STORE,
        "content-type": file.contentType,
        "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      },
    });
  });
}

export async function POST(request: Request, context: Context) {
  const { resource, id } = await context.params;
  return userRoute(request, ["admin"], async (user) => {
    const data = await body(request);
    if (resource === "doctors") {
      const decision = text(data.decision);
      if (
        decision !== "approved" &&
        decision !== "rejected" &&
        decision !== "suspended"
      ) {
        throw new AppError("invalid_field");
      }
      // A request without the state of its card counts as out of date.
      return decideDoctor(user.id, id, decision, text(data.note), text(data.seen));
    }
    if (resource === "patients")
      return setPatientActive(user.id, id, data.active === true);
    throw new AppError("not_found", 404);
  });
}
