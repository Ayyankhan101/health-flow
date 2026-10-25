import { submitTurn } from "@/lib/server/interviews";
import { isSameOrigin } from "@/lib/server/auth";
import { clientIp, json, readJson } from "@/lib/server/http";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { hashWithSessionSecret } from "@/lib/crypto";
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
  const limit = await consumeRateLimit(`turn:${hashToken(token)}`, 45, 60);
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const body = await readJson<{ text?: string; intent?: "skip" | "stop" }>(request);
  if (!body || (typeof body.text !== "string" && !body.intent)) {
    return json({ error: "empty" }, 400);
  }

  const result = await submitTurn(
    token,
    body.text ?? "",
    hashWithSessionSecret(clientIp(request)),
    body.intent,
  );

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
