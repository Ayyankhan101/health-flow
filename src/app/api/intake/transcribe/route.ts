import { body, text, userRoute } from "@/lib/server/api";
import { transcribeClip } from "@/lib/server/intake";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return transcribeClip(user.id, {
      audio: text(data.audio),
      contentType: text(data.contentType),
      locale: text(data.locale),
    });
  });
}
