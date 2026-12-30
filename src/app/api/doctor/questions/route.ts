import { body, userRoute } from "@/lib/server/api";
import { resetQuestions, saveQuestions } from "@/lib/server/questions";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return userRoute(request, ["doctor"], async (user) =>
    saveQuestions(user.id, (await body(request)).questions),
  );
}

export function DELETE(request: Request) {
  return userRoute(request, ["doctor"], (user) => resetQuestions(user.id));
}
