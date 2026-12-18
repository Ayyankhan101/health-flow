import { publicRoute } from "@/lib/server/api";
import { attachableReport } from "@/lib/server/appointments";
import { freeSlots, getDoctor } from "@/lib/server/doctors";
import { AppError } from "@/lib/server/errors";
import { currentUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Open times for a verified doctor, and the report a patient could attach. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return publicRoute(request, async () => {
    if (!(await getDoctor(id))) throw new AppError("not_found", 404);
    const user = await currentUser();
    return {
      slots: await freeSlots(id),
      signedInAs: user?.role ?? null,
      submissionId: user?.role === "patient" ? await attachableReport(user.id) : null,
    };
  });
}
