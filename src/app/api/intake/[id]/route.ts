import { body, text, userRoute } from "@/lib/server/api";
import { answerFollowUp } from "@/lib/server/intake";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return answerFollowUp(user.id, id, {
      text: text(data.text),
      skip: data.skip === true,
    });
  });
}
