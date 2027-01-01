import { body, text, userRoute } from "@/lib/server/api";
import { openOwnRecord } from "@/lib/server/files";

export const dynamic = "force-dynamic";

/** The patient's own record, for the profile and the health records page. A POST, so the password is never part of an address. */
export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return openOwnRecord(user.id, text(data.password), {
      coming: data.coming === true,
    });
  });
}
