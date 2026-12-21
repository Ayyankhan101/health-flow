import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { connectionOptions, dataConfig, poolSize } from "./config";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  healthflowPool?: Pool;
};

function connectionString(): string {
  const url = dataConfig().databaseUrl;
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

function createDb() {
  return drizzle(getPool(), { schema });
}

export type Db = ReturnType<typeof createDb>;

let instance: Db | undefined;

// Opened on first use, not on import: `next build` and preview deployments
// import every route and must not need a database.
export const db: Db = new Proxy({} as Db, {
  get(_target, property) {
    instance ??= createDb();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
export { schema };
