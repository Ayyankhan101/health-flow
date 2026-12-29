import { body, text, userRoute } from "@/lib/server/api";
import { answerFollowUp, changeAnswer, removeDraft } from "@/lib/server/intake";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Answers the current question, or with `change` asks an earlier one again. */
export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    if (data.change) return changeAnswer(user.id, id, text(data.change));
    return answerFollowUp(user.id, id, {
      text: text(data.text),
      skip: data.skip === true,
      question: text(data.question),
    });
  });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], (user) => removeDraft(user.id, id));
}
