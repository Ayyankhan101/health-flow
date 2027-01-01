import { userRoute } from "@/lib/server/api";
import { removePatientFile } from "@/lib/server/files";

export const dynamic = "force-dynamic";

/** The patient removes one of their own files for good. */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], (user) => removePatientFile(user.id, id));
}
