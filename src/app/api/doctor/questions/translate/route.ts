import { body, text, userRoute } from "@/lib/server/api";
import { translateQuestion } from "@/lib/server/questions";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return userRoute(request, ["doctor"], async (user) => {
    const data = await body(request);
    return translateQuestion(user.id, { text: text(data.text), from: text(data.from) });
  });
}
