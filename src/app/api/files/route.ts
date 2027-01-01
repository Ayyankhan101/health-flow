import { body, text, userRoute } from "@/lib/server/api";
import { addPatientFile } from "@/lib/server/files";

export const dynamic = "force-dynamic";

/** The patient adds a paper from an earlier doctor visit. */
export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return addPatientFile(user.id, {
      filename: text(data.filename),
      data: text(data.data),
    });
  });
}
