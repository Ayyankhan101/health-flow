import { body, text, userRoute } from "@/lib/server/api";
import { openOwnFile } from "@/lib/server/files";
import { fileResponse } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** One of the patient's own files. A POST, so the pass is never part of an address. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return fileResponse(await openOwnFile(user.id, id, text(data.pass)));
  });
}
