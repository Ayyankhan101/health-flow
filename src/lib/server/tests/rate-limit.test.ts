import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashToken } from "@/packages/tenancy";
import {
  consumeLoginRateLimits,
  LOGIN_ACCOUNT_LIMIT,
  LOGIN_IP_LIMIT,
} from "../rate-limit";

beforeEach(async () => {
  await resetDatabase();
});

describe("consumeLoginRateLimits", () => {
  it("caps the configured limits per window", () => {
    expect(LOGIN_IP_LIMIT).toBe(10);
    expect(LOGIN_ACCOUNT_LIMIT).toBe(20);
  });

  it("blocks an account that is hammered from many different IPs", async () => {
    for (let i = 0; i < LOGIN_ACCOUNT_LIMIT; i += 1) {
      const attempt = await consumeLoginRateLimits(`ip-${i}`, "victim@example.test");
      expect(attempt.allowed).toBe(true);
    }

    const blocked = await consumeLoginRateLimits("fresh-ip", "victim@example.test");
    expect(blocked.allowed).toBe(false);
  });

  it("keeps accounts and the per-IP cap independent of each other", async () => {
    for (let i = 0; i < LOGIN_IP_LIMIT; i += 1) {
      await consumeLoginRateLimits("shared-ip", "victim@example.test");
    }
    const ipBlocked = await consumeLoginRateLimits("shared-ip", "victim@example.test");
    expect(ipBlocked.allowed).toBe(false);

    // A different account from a different IP is untouched by both counters.
    const other = await consumeLoginRateLimits("fresh-ip", "other@example.test");
    expect(other.allowed).toBe(true);
  });

  it("folds case and spacing so they cannot mint new buckets", async () => {
    for (let i = 0; i < LOGIN_ACCOUNT_LIMIT; i += 1) {
      const attempt = await consumeLoginRateLimits(`ip-${i}`, "0300 1234567");
      expect(attempt.allowed).toBe(true);
    }
    const blocked = await consumeLoginRateLimits("fresh-ip", " 0300-1234567 ");
    expect(blocked.allowed).toBe(false);
  });

  it("stores a contact so that it cannot be found by trying every number", async () => {
    await consumeLoginRateLimits("an-ip", "0300 1234567");
    const keys = (await db.select().from(rateLimit)).map((row) => row.key);
    expect(keys).toHaveLength(2);
    expect(keys).not.toContain(`login-account:${hashToken("03001234567")}`);
  });

  it("forgets windows that ended more than a day ago", async () => {
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    await db.insert(rateLimit).values([
      { key: "old", windowStart: hoursAgo(25), count: 1 },
      { key: "recent", windowStart: hoursAgo(1), count: 1 },
    ]);
    await consumeLoginRateLimits("an-ip", "someone@example.test");
    const keys = (await db.select().from(rateLimit)).map((row) => row.key);
    expect(keys).toContain("recent");
    expect(keys).not.toContain("old");
  });
});
