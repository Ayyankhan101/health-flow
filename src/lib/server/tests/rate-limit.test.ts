import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { runRetention } from "../retention";
import { consumeLoginRateLimits, LOGIN_EMAIL_LIMIT, LOGIN_IP_LIMIT } from "../rate-limit";

beforeEach(async () => {
  await resetDatabase();
});

describe("consumeLoginRateLimits", () => {
  it("caps the configured limits per window", () => {
    expect(LOGIN_IP_LIMIT).toBe(10);
    expect(LOGIN_EMAIL_LIMIT).toBe(20);
  });

  it("blocks an email that is hammered from many different IPs", async () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT; i += 1) {
      const attempt = await consumeLoginRateLimits(`ip-${i}`, "victim@clinic.test");
      expect(attempt.allowed).toBe(true);
    }

    const blocked = await consumeLoginRateLimits("fresh-ip", "victim@clinic.test");
    expect(blocked.allowed).toBe(false);
  });

  it("keeps emails and the per-IP cap independent of each other", async () => {
    for (let i = 0; i < LOGIN_IP_LIMIT; i += 1) {
      await consumeLoginRateLimits("shared-ip", "victim@clinic.test");
    }
    const ipBlocked = await consumeLoginRateLimits("shared-ip", "victim@clinic.test");
    expect(ipBlocked.allowed).toBe(false);

    // A different e-mail from a different IP is untouched by both counters.
    const other = await consumeLoginRateLimits("fresh-ip", "other@clinic.test");
    expect(other.allowed).toBe(true);
  });

  it("normalises the e-mail so case and padding cannot mint new buckets", async () => {
    for (let i = 0; i < LOGIN_EMAIL_LIMIT; i += 1) {
      const attempt = await consumeLoginRateLimits(`ip-${i}`, "victim@clinic.test");
      expect(attempt.allowed).toBe(true);
    }
    const blocked = await consumeLoginRateLimits("fresh-ip", "  Victim@Clinic.Test ");
    expect(blocked.allowed).toBe(false);
  });
});

describe("runRetention purges stale rate-limit windows", () => {
  it("deletes windows older than a day and keeps current ones", async () => {
    await db.insert(rateLimit).values([
      {
        key: "login:old",
        windowStart: new Date(Date.now() - 25 * 60 * 60 * 1000),
        count: 5,
      },
      {
        key: "login:fresh",
        windowStart: new Date(Date.now() - 30 * 1000),
        count: 1,
      },
    ]);

    const result = await runRetention();
    expect(result.rateLimitWindowsDeleted).toBe(1);

    const remaining = await db.select().from(rateLimit);
    expect(remaining.map((row) => row.key)).toEqual(["login:fresh"]);
  });
});
