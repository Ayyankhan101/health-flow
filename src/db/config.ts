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
 * supplied in DATABASE_CA_CERT. An explicit `sslmode` in the URL wins.
 */
export function connectionOptions(
  url: string,
  env: Env = process.env,
): { connectionString: string; ssl?: { ca?: string; rejectUnauthorized: boolean } } {
  if (isLocalDatabase(url) || /[?&]sslmode=/.test(url)) return { connectionString: url };
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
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
