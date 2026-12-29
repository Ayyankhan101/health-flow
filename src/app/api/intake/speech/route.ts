import { userRoute } from "@/lib/server/api";
import { NO_STORE } from "@/lib/server/http";
import { readAloud } from "@/lib/server/read-aloud";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const asked = new URL(request.url).searchParams;
    const clip = await readAloud(user.id, {
      locale: asked.get("locale") ?? "",
      draft: asked.get("draft") ?? undefined,
      question: asked.get("question") ?? undefined,
    });
    // Not kept by the browser: the question alone can be private on a shared phone.
    return new Response(new Uint8Array(clip), {
      headers: { ...NO_STORE, "content-type": "audio/mpeg" },
    });
  });
}
