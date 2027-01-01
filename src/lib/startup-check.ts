import { dataConfig, isLocalDatabase, type DataConfig } from "@/db/config";
import { allowedOrigins, trustedOrigins } from "@/lib/origin";
import { relayProblems } from "@/packages/relay";
import { CONSENT_COMPANIES } from "@/packages/tenancy";

type Env = Record<string, string | undefined>;

/** Services that run on a machine of one's own, or not at all. */
const OWN_SERVICES = new Set(["fake", "ollama", "local"]);

/** Whether the setting sends patients' words to a company the consent text leaves out. */
const goesToAnUnnamedCompany = (setting = "") =>
  setting
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .some(
      (name) =>
        name && !OWN_SERVICES.has(name) && !Object.hasOwn(CONSENT_COMPANIES, name),
    );

const MIN_SECRET = 32;

const VERIFYING_MODES = new Set(["prefer", "require", "verify-ca", "verify-full"]);

/** The query after the address, read the way `pg` reads it. */
const queryOf = (url: string) => new URLSearchParams(url.split("?")[1] ?? "");

/** True when `pg` stays on this machine: a `host=` in the query wins over the address. */
function staysLocal(url: string): boolean {
  const host = queryOf(url).get("host");
  if (!host) return isLocalDatabase(url);
  return host.startsWith("/") || isLocalDatabase(`postgres://${host}`);
}

/**
 * True unless every TLS setting in the URL is one with which `pg` checks the server's
 * certificate. An allow-list, so an unknown, empty or repeated setting is refused.
 */
function skipsVerification(url: string): boolean {
  const query = queryOf(url);
  const modes = query.getAll("sslmode");
  const switches = query.getAll("ssl");
  if (modes.length > 1 || switches.length > 1) return true;
  if (switches.some((value) => value !== "true" && value !== "1")) return true;
  const [mode] = modes;
  if (mode === undefined) return false;
  if (!VERIFYING_MODES.has(mode)) return true;
  return (
    query.get("uselibpqcompat") === "true" && (mode === "require" || mode === "prefer")
  );
}

/** Everything wrong with a production configuration, by variable name, never by value. */
export function productionProblems(env: Env): string[] {
  let data: DataConfig;
  try {
    data = dataConfig(env);
  } catch (error) {
    // These messages name variables only.
    return [(error as Error).message];
  }
  const prefix = data.mode === "demo" ? "DEMO_" : "";
  const problems: string[] = [];

  for (const [name, value] of [
    ["SESSION_SECRET", data.sessionSecret],
    ["PHONE_ENCRYPTION_KEY", data.encryptionKey],
  ]) {
    if (!value || value.length < MIN_SECRET) {
      problems.push(`${prefix}${name} must be set to at least ${MIN_SECRET} characters`);
    }
  }

  const url = data.databaseUrl;
  if (!url) {
    problems.push(`${prefix}DATABASE_URL is not set`);
  } else if (!staysLocal(url)) {
    if (skipsVerification(url)) {
      problems.push(`${prefix}DATABASE_URL turns certificate verification off`);
    } else if (!/[?&]sslmode=/.test(url) && !env.DATABASE_CA_CERT) {
      problems.push("DATABASE_CA_CERT is required for a hosted database");
    }
  }

  const real = env.DATABASE_URL;
  if (data.mode === "demo" && real && !staysLocal(real) && skipsVerification(real)) {
    problems.push("DATABASE_URL turns certificate verification off");
  }

  const origins = allowedOrigins(trustedOrigins(env));
  // "host:3000" with no scheme parses, to an origin no browser ever sends.
  if (!origins.some((origin) => /^https?:/.test(origin))) {
    problems.push("APP_ORIGIN must name the address people open");
  }
  // A server of one's own may be plain HTTP (ADR-0007); Vercel never is.
  if (env.VERCEL && env.COOKIE_SECURE === "0") {
    problems.push("COOKIE_SECURE must not be 0 on Vercel");
  }
  // It has no effect on real data (ADR-0024), so there it can only be a mistake.
  if (data.mode === "real" && env.DEMO_CALL_ANYTIME) {
    problems.push("DEMO_CALL_ANYTIME is for the demo only");
  }
  problems.push(...relayProblems(env));
  for (const name of ["LLM_PROVIDER", "SPEECH_PROVIDER"]) {
    if (goesToAnUnnamedCompany(env[name])) {
      problems.push(`${name} has a service that the consent text does not name`);
    }
  }
  return problems;
}

/** Throws in production when something is missing. Previews may run without a database. */
export function assertProductionEnv(env: Env): void {
  if (env.NODE_ENV !== "production" || env.VERCEL_ENV === "preview") return;
  const problems = productionProblems(env);
  if (problems.length > 0) {
    throw new Error(`Refusing to start in production:\n- ${problems.join("\n- ")}`);
  }
}
