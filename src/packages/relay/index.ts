import { cloudflareServers } from "./lib/cloudflare";
import { ownRelay } from "./lib/own";
import type { IceServer } from "./lib/types";

export type { IceServer } from "./lib/types";

type Env = Record<string, string | undefined>;

/** Long enough for any visit, and useless to whoever finds it a day later. */
const LOGIN_SECONDS = 2 * 60 * 60;

/** Free and without an account: it only tells a browser its own public address. */
const STUN_OF_CLOUDFLARE = "stun:stun.cloudflare.com:3478";

const list = (value = "") =>
  value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

/**
 * The servers that help two browsers find each other, with a fresh login for the
 * relay. Each call makes a login, so ask once for each person who joins. A relay that
 * gives no answer is logged and left out: the direct way may still work.
 */
export async function iceServers(
  env: Env = process.env,
  now: number = Date.now(),
): Promise<IceServer[]> {
  const stun = list(env.STUN_URLS);
  const keyId = env.CLOUDFLARE_TURN_KEY_ID;
  const token = env.CLOUDFLARE_TURN_API_TOKEN;
  if (keyId && token) {
    try {
      return await cloudflareServers({ keyId, token, seconds: LOGIN_SECONDS });
    } catch (error) {
      console.error("The call relay gave no login", (error as Error).message);
      return [{ urls: stun.length > 0 ? stun : [STUN_OF_CLOUDFLARE] }];
    }
  }
  const turn = list(env.TURN_URLS);
  return [
    ...(stun.length > 0 ? [{ urls: stun }] : []),
    ...(turn.length > 0 && env.TURN_SECRET
      ? [ownRelay(turn, env.TURN_SECRET, Math.floor(now / 1000) + LOGIN_SECONDS)]
      : []),
  ];
}

/**
 * Settings of which only one half is there: calls would go without a relay, unsaid. And
 * addresses that a browser does not take: it would refuse to make the call at all.
 */
export function relayProblems(env: Env): string[] {
  const problems = [
    ["CLOUDFLARE_TURN_KEY_ID", "CLOUDFLARE_TURN_API_TOKEN"],
    ["TURN_URLS", "TURN_SECRET"],
  ].flatMap(([one, other]) => {
    if (Boolean(env[one!]) === Boolean(env[other!])) return [];
    return env[one!] ? [`${other} is not set`] : [`${one} is not set`];
  });
  if (!list(env.STUN_URLS).every((url) => /^stuns?:./.test(url))) {
    problems.push("STUN_URLS may hold only addresses that begin with stun: or stuns:");
  }
  if (!list(env.TURN_URLS).every((url) => /^turns?:./.test(url))) {
    problems.push("TURN_URLS may hold only addresses that begin with turn: or turns:");
  }
  return problems;
}
