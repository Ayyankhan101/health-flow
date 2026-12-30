import { existsSync, readdirSync, statSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, getPool } from "@/db/client";
import { userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { DEMO_PEOPLE, demoPhoto, demoPhotos } from "../demo-photos";

const FOLDER = "public/img/people";
const DOMAIN = "demo.example.test";

/** The demo data of this process: the test database, under the demo names. */
function demoMode() {
  vi.stubEnv("DEMO_DATABASE_URL", process.env.DATABASE_URL);
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("DEMO_PHONE_ENCRYPTION_KEY", "demo-key-0123456789-abcdefghijklmnopqrstuv");
  vi.stubEnv("DEMO_SESSION_SECRET", "demo-session-secret");
  vi.stubEnv("DATA_MODE", "demo");
}

async function anAccount(email: string | null) {
  const [row] = await db
    .insert(userAccount)
    .values({
      role: "doctor",
      fullName: "Dr. Test",
      email,
      mobile: email ? null : "+923001234567",
      passwordHash: "x",
    })
    .returning({ id: userAccount.id });
  return row!.id;
}

beforeEach(resetDatabase);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("pictures of the fictional people", () => {
  it("belong to the demo accounts, in demo mode", () => {
    demoMode();
    expect(demoPhoto(`doctor01@${DOMAIN}`)).toBe("/img/people/doctor01.webp");
    expect(demoPhoto(`patient100@${DOMAIN}`)).toBe("/img/people/patient100.webp");
    expect(demoPhoto(`record.ps@${DOMAIN}`)).toBe("/img/people/record.ps.webp");
  });

  it("are never given to anybody else", () => {
    demoMode();
    for (const email of [
      null,
      "doctor01@example.com",
      `doctor01@${DOMAIN}.example.com`,
      `doctor21@${DOMAIN}`,
      `patient000@${DOMAIN}`,
      `admin@${DOMAIN}`,
      `../hero@${DOMAIN}`,
    ])
      expect(demoPhoto(email), String(email)).toBeNull();
  });

  it("are not shown with the real data, which is not asked", async () => {
    const id = await anAccount(`doctor01@${DOMAIN}`);
    const asked = vi.spyOn(getPool(), "query");
    expect(demoPhoto(`doctor01@${DOMAIN}`)).toBeNull();
    expect(await demoPhotos([id])).toEqual({});
    expect(asked).not.toHaveBeenCalled();
  });

  it("are found for a list of people", async () => {
    demoMode();
    const known = await anAccount(`doctor02@${DOMAIN}`);
    const visitor = await anAccount("someone@example.test");
    const withoutEmail = await anAccount(null);
    expect(await demoPhotos([known, visitor, withoutEmail, known])).toEqual({
      [known]: "/img/people/doctor02.webp",
    });
    expect(await demoPhotos([])).toEqual({});
  });

  it("are all there, and small enough for a list of a hundred", () => {
    expect(DEMO_PEOPLE).toHaveLength(124);
    for (const name of DEMO_PEOPLE) {
      const file = `${FOLDER}/${name}.webp`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeLessThan(20_000);
    }
    const files = readdirSync(FOLDER).filter((file) => !file.startsWith("."));
    expect(files).toHaveLength(DEMO_PEOPLE.length);
  });
});
