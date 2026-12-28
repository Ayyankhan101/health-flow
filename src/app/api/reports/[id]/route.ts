import { body, userRoute } from "@/lib/server/api";
import { saveReport } from "@/lib/server/reports";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], async (user) => {
    const edits = (await body(request)).edits;
    return saveReport(user.id, id, (edits ?? {}) as Record<string, unknown>);
  });
}
