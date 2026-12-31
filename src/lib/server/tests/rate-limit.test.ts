import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashToken } from "@/packages/tenancy";
import { translator, errorText } from "@/i18n/app";
import {
  consumeLoginRateLimits,
  LOGIN_ACCOUNT_LIMIT,
  LOGIN_IP_LIMIT,
  takeRate,
} from "../rate-limit";
import { stopTheClock } from "./fixtures";

beforeEach(async () => {
  stopTheClock();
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

  it("counts every way of writing one mobile number as one account", async () => {
    const forms = [
      "03001234567",
      "+923001234567",
      "0092 300 1234567",
      "(0300) 123-4567",
      "+92 300-1234567",
    ];
    for (let i = 0; i < LOGIN_ACCOUNT_LIMIT; i += 1) {
      const attempt = await consumeLoginRateLimits(`ip-${i}`, forms[i % forms.length]!);
      expect(attempt.allowed).toBe(true);
    }
    for (const form of forms) {
      expect((await consumeLoginRateLimits("fresh-ip", form)).allowed).toBe(false);
    }
  });

  it("counts an e-mail address once, whatever its case or padding", async () => {
    const forms = ["Victim@Example.test", " victim@example.test ", "VICTIM@EXAMPLE.TEST"];
    for (let i = 0; i < LOGIN_ACCOUNT_LIMIT; i += 1) {
      await consumeLoginRateLimits(`ip-${i}`, forms[i % forms.length]!);
    }
    expect(
      (await consumeLoginRateLimits("fresh-ip", "victim@example.test")).allowed,
    ).toBe(false);
  });

  it("keeps two different numbers apart", async () => {
    for (let i = 0; i < LOGIN_ACCOUNT_LIMIT; i += 1) {
      await consumeLoginRateLimits(`ip-${i}`, "03001234567");
    }
    expect((await consumeLoginRateLimits("fresh-ip", "03007654321")).allowed).toBe(true);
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

describe("takeRate", () => {
  const refusal = async (windowSeconds: number) => {
    await takeRate(`test:${windowSeconds}`, 1, windowSeconds);
    return takeRate(`test:${windowSeconds}`, 1, windowSeconds).catch((error) => error);
  };

  it("asks for a minute where a minute is all that is needed", async () => {
    expect(await refusal(60)).toMatchObject({ code: "rate_limited", status: 429 });
  });

  it.each([600, 900])(
    "says 'a few minutes' where the window is %i seconds",
    async (window) => {
      expect(await refusal(window)).toMatchObject({
        code: "rate_limited_later",
        status: 429,
      });
    },
  );

  it("has both sentences in every language, and they do not promise a minute", () => {
    for (const locale of ["en", "ur", "roman_ur", "ps"] as const) {
      expect(errorText(locale, "rate_limited_later")).not.toBe(
        errorText(locale, "rate_limited"),
      );
      expect(errorText(locale, "rate_limited_later")).not.toBe(
        translator(locale)("err_server_error"),
      );
    }
    expect(errorText("en", "rate_limited_later")).toBe("Try again in a few minutes.");
  });
});
