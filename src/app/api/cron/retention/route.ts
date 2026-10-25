import { json } from "@/lib/server/http";
import { runRetention } from "@/lib/server/retention";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization");

  if (!secret) {
    return json({ error: "CRON_SECRET is not configured" }, 503);
  }
  if (provided !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const result = await runRetention();
  return json({ ok: true, ...result });
}
