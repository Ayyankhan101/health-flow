import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clinic, doctor, doctorSession } from "@/db/schema";
import { POST as tourRoute } from "@/app/api/clinic/tour/route";
import { resetDatabase } from "@/db/testing";
import { createToken, hashPassword, hashToken, sessionExpiry } from "@/packages/tenancy";
import { completeDoctorTour, hasCompletedTour } from "../tour";

/**
 * The route reads the session cookie through `next/headers`, which only exists
 * inside a real request. A Map-backed store stands in for it so the guarded
 * path itself — not a re-implementation — is what the tests exercise.
 */
const { cookieStore } = vi.hoisted(() => ({ cookieStore: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieStore.has(name) ? { name, value: cookieStore.get(name)! } : undefined,
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
}));

const url = "http://127.0.0.1:3055/api/clinic/tour";

let doctorId: string;

async function seedDoctor(): Promise<void> {
  const [clinicRow] = await db.insert(clinic).values({ name: "Tour Clinic" }).returning();
  const passwordHash = await hashPassword("integration-test-password");
  const [doctorRow] = await db
    .insert(doctor)
    .values({
      clinicId: clinicRow.id,
      email: "tour@clinic.test",
      passwordHash,
      displayName: "Dr Tour",
      role: "admin",
    })
    .returning();
  doctorId = doctorRow.id;
}

/** Sign the seeded doctor in the way `signIn` would: a token, hashed at rest. */
async function signInViaCookie(): Promise<void> {
  const token = createToken();
  await db.insert(doctorSession).values({
    doctorId,
    tokenHash: hashToken(token),
    expiresAt: sessionExpiry(),
  });
  cookieStore.set("hf_session", token);
}

async function tourStamp(): Promise<Date | null> {
  const [row] = await db
    .select({ tourCompletedAt: doctor.tourCompletedAt })
    .from(doctor)
    .where(eq(doctor.id, doctorId));
  return row.tourCompletedAt;
}

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  cookieStore.clear();
  await seedDoctor();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("completeDoctorTour", () => {
  it("stamps the doctor once and never moves the record on a replay", async () => {
    expect(await hasCompletedTour(doctorId)).toBe(false);

    await completeDoctorTour(doctorId);
    const first = await tourStamp();
    expect(first).toBeTruthy();
    expect(await hasCompletedTour(doctorId)).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 5));
    await completeDoctorTour(doctorId);
    expect((await tourStamp())?.getTime()).toBe(first?.getTime());
  });
});

describe("POST /api/clinic/tour", () => {
  it("refuses an unsigned request without touching the doctor row", async () => {
    const response = await tourRoute(new Request(url, { method: "POST" }));
    expect(response.status).toBe(401);
    expect(await tourStamp()).toBeNull();
  });

  it("refuses a cross-origin request even with a valid session", async () => {
    vi.stubEnv("APP_ORIGIN", "https://clinic.example");
    await signInViaCookie();

    const response = await tourRoute(
      new Request(url, {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(response.status).toBe(403);
    expect(await tourStamp()).toBeNull();
  });

  it("marks the tour seen for the signed-in doctor", async () => {
    await signInViaCookie();

    const response = await tourRoute(new Request(url, { method: "POST" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(await tourStamp()).toBeTruthy();

    // Replaying the tour must not re-open it on the next sign-in.
    expect(await hasCompletedTour(doctorId)).toBe(true);
  });

  it("leaves other doctors untouched", async () => {
    await signInViaCookie();
    const [clinicRow] = await db
      .select()
      .from(clinic)
      .where(eq(clinic.name, "Tour Clinic"));
    const passwordHash = await hashPassword("integration-test-password");
    const [other] = await db
      .insert(doctor)
      .values({
        clinicId: clinicRow.id,
        email: "other@clinic.test",
        passwordHash,
        displayName: "Dr Other",
      })
      .returning();

    await tourRoute(new Request(url, { method: "POST" }));

    const [unchanged] = await db
      .select({ tourCompletedAt: doctor.tourCompletedAt })
      .from(doctor)
      .where(and(eq(doctor.id, other.id), isNull(doctor.tourCompletedAt)));
    expect(unchanged).toBeTruthy();
  });
});
