import { signIn, isSameOrigin } from "@/lib/server/auth";
import { clientIp, json, readJson } from "@/lib/server/http";
import { consumeLoginRateLimits } from "@/lib/server/rate-limit";
import { hashWithSessionSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const body = await readJson<{ email?: string; password?: string }>(request);
  if (!body?.email || !body?.password) {
    return json({ error: "E-mail and password are required." }, 400);
  }

  const limit = await consumeLoginRateLimits(
    hashWithSessionSecret(clientIp(request)),
    body.email,
  );
  if (!limit.allowed) {
    return json({ error: "Too many attempts. Wait a minute and try again." }, 429);
  }

  const result = await signIn(body.email, body.password);
  if (!result.ok) {
    return json({ error: result.error }, 401);
  }

  return json({ ok: true });
}
