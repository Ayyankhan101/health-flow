import { body, text, userRoute } from "@/lib/server/api";
import { saveApproved } from "@/lib/server/report-page";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], async (user) => {
    const { edits, pass } = await body(request);
    return saveApproved(
      user.id,
      id,
      (edits ?? {}) as Record<string, unknown>,
      text(pass),
    );
  });
}
