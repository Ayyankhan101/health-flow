import { userRoute } from "@/lib/server/api";
import { openDoctorsFile } from "@/lib/server/files";
import { fileResponse } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** A paper the patient added, opened by the doctor of this visit. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  const { id, fileId } = await context.params;
  return userRoute(request, ["doctor"], async (user) =>
    fileResponse(await openDoctorsFile(user.id, id, fileId)),
  );
}
