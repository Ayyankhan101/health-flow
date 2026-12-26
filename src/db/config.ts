type Env = Record<string, string | undefined>;

const LOCAL_HOSTS = new Set(["", "localhost", "127.0.0.1", "[::1]"]);

export function isLocalDatabase(url: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * A hosted database is always reached over TLS. Providers such as Supabase sign
 * with their own authority, so the certificate is only verified when that CA is
 * supplied in DATABASE_CA_CERT, which production requires. An explicit `sslmode` in the URL wins.
 */
export function connectionOptions(
  url: string,
  env: Env = process.env,
): { connectionString: string; ssl?: { ca?: string; rejectUnauthorized: boolean } } {
  if (isLocalDatabase(url) || /[?&]sslmode=/.test(url)) return { connectionString: url };
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  if (!ca && env.NODE_ENV === "production") {
    throw new Error("DATABASE_CA_CERT is required in production for a hosted database");
  }
  return {
    connectionString: url,
    ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  };
}

/** Each serverless instance holds its own pool, so each pool stays small. */
export function poolSize(env: Env = process.env): number {
  const configured = Number(env.DATABASE_POOL_MAX);
  if (Number.isInteger(configured) && configured > 0) return configured;
  return env.VERCEL ? 3 : 10;
}

export type DataMode = "real" | "demo";

/**
 * Which data this deployment serves. Unset, empty or `real` is the real data. `demo`
 * is a separate, fictional database. Anything else is refused, so a typo can never
 * quietly pick a side. The trim covers `echo demo | vercel env add`.
 */
export function dataMode(env: Env = process.env): DataMode {
  const value = (env.DATA_MODE ?? "").trim().toLowerCase();
  if (value === "" || value === "real") return "real";
  if (value === "demo") return "demo";
  throw new Error('DATA_MODE must be "real" or "demo"');
}

export interface DataConfig {
  mode: DataMode;
  databaseUrl: string | undefined;
  encryptionKey: string | undefined;
  sessionSecret: string | undefined;
}

const DEMO_VARIABLES = {
  databaseUrl: "DEMO_DATABASE_URL",
  encryptionKey: "DEMO_PHONE_ENCRYPTION_KEY",
  sessionSecret: "DEMO_SESSION_SECRET",
} as const;

/**
 * The database URL and the two secrets, as a set. The demo set is separate from the
 * real one on purpose: demo rows are encrypted with the demo key, so a real value
 * mixed in would fail to decrypt or, worse, write real data into the demo database.
 * Demo mode therefore needs all three and never falls back to a real value. Real mode
 * returns what is set and leaves each caller to report its own missing value.
 */
export function dataConfig(env: Env = process.env): DataConfig {
  if (dataMode(env) === "real") {
    return {
      mode: "real",
      databaseUrl: env.DATABASE_URL,
      encryptionKey: env.PHONE_ENCRYPTION_KEY,
      sessionSecret: env.SESSION_SECRET,
    };
  }
  const missing = Object.values(DEMO_VARIABLES).filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`DATA_MODE is demo but ${missing.join(", ")} not set`);
  }
  // A demo value equal to the real one means the demo set was filled in from the real
  // one by mistake, which would put demo rows in the real database.
  const same = [
    ["databaseUrl", "DATABASE_URL"],
    ["encryptionKey", "PHONE_ENCRYPTION_KEY"],
    ["sessionSecret", "SESSION_SECRET"],
  ] as const;
  for (const [field, realName] of same) {
    const demoName = DEMO_VARIABLES[field];
    if (env[realName] && env[realName] === env[demoName]) {
      throw new Error(
        `${demoName} is the same as ${realName}; the demo data needs its own`,
      );
    }
  }
  return {
    mode: "demo",
    databaseUrl: env[DEMO_VARIABLES.databaseUrl],
    encryptionKey: env[DEMO_VARIABLES.encryptionKey],
    sessionSecret: env[DEMO_VARIABLES.sessionSecret],
  };
}

/**
 * The demo password is in the repository, so a hosted database needs its own:
 * a published password on a public address would let anyone sign in.
 */
export function seedPassword(url: string, env: Env, committed: string): string {
  if (env.SEED_PASSWORD) return env.SEED_PASSWORD;
  if (isLocalDatabase(url)) return committed;
  throw new Error(
    "This database is not on this machine. Set SEED_PASSWORD (12 characters or more) to seed it.",
  );
}
