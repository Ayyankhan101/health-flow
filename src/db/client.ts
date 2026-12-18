import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { connectionOptions, poolSize } from "./config";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  healthflowPool?: Pool;
};

function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return url;
}

export function getPool(): Pool {
  if (!globalForDb.healthflowPool) {
    globalForDb.healthflowPool = new Pool({
      ...connectionOptions(connectionString()),
      max: poolSize(),
      idleTimeoutMillis: 30_000,
    });
  }
  return globalForDb.healthflowPool;
}

export const db = drizzle(getPool(), { schema });

export type Db = typeof db;
export { schema };
