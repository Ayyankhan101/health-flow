import { grantConsent } from "@/lib/server/interviews";
import { isSameOrigin } from "@/lib/server/auth";
import { clientIp, json, readJson, userAgent } from "@/lib/server/http";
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
  const limit = await consumeRateLimit(`consent:${hashToken(token)}`, 12, 60);
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const body = await readJson<{ locale?: string }>(request);
  const result = await grantConsent(
    token,
    body?.locale ?? "en",
    hashWithSessionSecret(clientIp(request)),
    hashWithSessionSecret(userAgent(request)),
  );

  if (!result.ok) {
    return json({ error: result.reason }, result.reason === "invalid" ? 404 : 410);
  }

  return json(result);
}
