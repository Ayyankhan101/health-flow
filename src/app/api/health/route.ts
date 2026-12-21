import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { dataMode } from "@/db/config";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Public on purpose: the switch script reads it to confirm a redeploy took effect. */
function currentMode(): string {
  try {
    return dataMode();
  } catch {
    return "invalid";
  }
}

export async function GET() {
  const mode = currentMode();
  try {
    await db.execute(sql`select 1`);
    return json({ ok: true, database: "up", mode });
  } catch {
    return json({ ok: false, database: "down", mode }, 503);
  }
}
