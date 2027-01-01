import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { iceServers, relayProblems } from "../index";

const NOW = Date.parse("2028-01-01T00:00:00Z");
const KEY = { CLOUDFLARE_TURN_KEY_ID: "key-1", CLOUDFLARE_TURN_API_TOKEN: "token-1" };
const STUN_OF_CLOUDFLARE = { urls: ["stun:stun.cloudflare.com:3478"] };
const FROM_CLOUDFLARE = [
  { urls: ["stun:stun.cloudflare.com:3478"] },
  {
    urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
    username: "u",
    credential: "c",
  },
];

/** Cloudflare, as far as its documentation describes it. */
function cloudflare(answer: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(async () => answer());
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the servers a call may use", () => {
  it("has none until one is set", async () => {
    expect(await iceServers({}, NOW)).toEqual([]);
    expect(await iceServers({ STUN_URLS: " stun:a:1 , stun:b:2," }, NOW)).toEqual([
      { urls: ["stun:a:1", "stun:b:2"] },
    ]);
  });

  it("makes a login for its own relay that ends after two hours", async () => {
    const env = {
      STUN_URLS: "stun:a:1",
      TURN_URLS: "turn:relay.example:3478,turns:relay.example:5349",
      TURN_SECRET: "a-secret-for-tests",
    };
    // What coturn expects: when the login ends, in seconds, signed with the shared secret.
    const username = `${NOW / 1000 + 2 * 60 * 60}:call`;
    expect(await iceServers(env, NOW)).toEqual([
      { urls: ["stun:a:1"] },
      {
        urls: ["turn:relay.example:3478", "turns:relay.example:5349"],
        username,
        credential: createHmac("sha1", env.TURN_SECRET).update(username).digest("base64"),
      },
    ]);
  });

  it("asks Cloudflare for a login of two hours, naming nobody", async () => {
    const fetchMock = cloudflare(() =>
      Response.json({ iceServers: FROM_CLOUDFLARE }, { status: 201 }),
    );
    expect(await iceServers(KEY, NOW)).toEqual(FROM_CLOUDFLARE);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(
      "https://rtc.live.cloudflare.com/v1/turn/keys/key-1/credentials/generate-ice-servers",
    );
    expect(init).toMatchObject({
      method: "POST",
      headers: { Authorization: "Bearer token-1", "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 7200 }),
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["refuses", () => new Response("no such key key-1", { status: 401 })],
    ["cannot be reached", () => Promise.reject(new Error("fetch failed"))],
    ["answers something else", () => Response.json({ iceServers: "none" })],
    ["answers no JSON", () => new Response("<html>")],
  ])("still tries the direct way when Cloudflare %s", async (_, answer) => {
    cloudflare(answer);
    expect(await iceServers(KEY, NOW)).toEqual([STUN_OF_CLOUDFLARE]);
    expect(await iceServers({ ...KEY, STUN_URLS: "stun:a:1" }, NOW)).toEqual([
      { urls: ["stun:a:1"] },
    ]);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("relay");
    expect(logged).not.toMatch(/token-1|key-1/);
  });
});

describe("a relay that is only half set up", () => {
  it("is named, because calls would fail without a word", () => {
    expect(relayProblems({})).toEqual([]);
    expect(relayProblems(KEY)).toEqual([]);
    expect(relayProblems({ TURN_URLS: "turn:a:1", TURN_SECRET: "s" })).toEqual([]);
    expect(relayProblems({ TURN_URLS: "turn:a:1" }).join()).toContain("TURN_SECRET");
    expect(relayProblems({ TURN_SECRET: "s" }).join()).toContain("TURN_URLS");
    expect(relayProblems({ ...KEY, CLOUDFLARE_TURN_API_TOKEN: "" }).join()).toContain(
      "CLOUDFLARE_TURN_API_TOKEN",
    );
    expect(relayProblems({ ...KEY, CLOUDFLARE_TURN_KEY_ID: "" }).join()).toContain(
      "CLOUDFLARE_TURN_KEY_ID",
    );
  });
});

describe("an address that no browser can use", () => {
  it("is named, because the browser would refuse to make the call at all", () => {
    expect(relayProblems({ STUN_URLS: "stun.example:3478" }).join()).toContain(
      "STUN_URLS",
    );
    expect(relayProblems({ STUN_URLS: "stun:a:1,turn:b:1" }).join()).toContain(
      "STUN_URLS",
    );
    const env = { TURN_URLS: "https://relay.example", TURN_SECRET: "s" };
    expect(relayProblems(env).join()).toContain("TURN_URLS");
    expect(
      relayProblems({
        STUN_URLS: " stun:a:1, stuns:b:2,",
        TURN_URLS: "turn:a:1?transport=tcp,turns:b:2",
        TURN_SECRET: "s",
      }),
    ).toEqual([]);
  });
});
