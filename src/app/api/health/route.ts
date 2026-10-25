import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return json({ ok: true, database: "up" });
  } catch {
    return json({ ok: false, database: "down" }, 503);
  }
}
