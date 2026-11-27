import { goBack } from "@/lib/server/interviews";
import { isSameOrigin } from "@/lib/server/auth";
import { json, readJson } from "@/lib/server/http";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { hashToken } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const { token } = await context.params;
  const limit = await consumeRateLimit(`back:${hashToken(token)}`, 30, 60);
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const body = await readJson<{ fromQuestionId?: string }>(request);
  if (!body || typeof body.fromQuestionId !== "string") {
    return json({ error: "empty" }, 400);
  }

  const result = await goBack(token, body.fromQuestionId);

  if (!result.ok) {
    const status =
      result.reason === "invalid"
        ? 404
        : result.reason === "consent_required"
          ? 403
          : result.reason === "empty"
            ? 400
            : 410;
    return json({ error: result.reason }, status);
  }

  return json(result);
}
