import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { auditEvent, clinic, doctor } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";
import { getClinicSettings, updateClinicPhone } from "../clinic-settings";

let admin: CurrentDoctor;
let plain: CurrentDoctor;
let clinicId: string;

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  const [clinicRow] = await db.insert(clinic).values({ name: "Shifa Clinic" }).returning();
  clinicId = clinicRow.id;
  const passwordHash = await hashPassword("integration-test-password");
  const make = async (email: string, role: "admin" | "doctor"): Promise<CurrentDoctor> => {
    const [row] = await db
      .insert(doctor)
      .values({ clinicId, email, passwordHash, displayName: email, role })
      .returning();
    return { id: row.id, clinicId, email, displayName: email, role };
  };
  admin = await make("admin@clinic.test", "admin");
  plain = await make("doctor@clinic.test", "doctor");
});

describe("clinic phone setting", () => {
  it("lets the clinic admin set the number patients can call, and records it", async () => {
    const result = await updateClinicPhone(admin, " 021 111 222 333 ");
    expect(result).toEqual({ ok: true, phone: "021 111 222 333" });

    const [row] = await db.select().from(clinic).where(eq(clinic.id, clinicId));
    expect(row.phone).toBe("021 111 222 333");
    expect((await getClinicSettings(admin)).phone).toBe("021 111 222 333");

    const events = await db.select().from(auditEvent);
    expect(events.some((event) => event.action === "clinic.phone_updated")).toBe(true);
  });

  it("clears the number when the field is left blank", async () => {
    await updateClinicPhone(admin, "021 111 222 333");
    expect(await updateClinicPhone(admin, "   ")).toEqual({ ok: true, phone: null });
    expect((await getClinicSettings(admin)).phone).toBeNull();
  });

  it("refuses something that cannot be dialled", async () => {
    expect(await updateClinicPhone(admin, "call us")).toEqual({ ok: false, error: "invalid" });
    expect(await updateClinicPhone(admin, "12")).toEqual({ ok: false, error: "invalid" });
  });

  it("is for the admin only", async () => {
    expect(await updateClinicPhone(plain, "021 111 222 333")).toEqual({
      ok: false,
      error: "forbidden",
    });
    const [row] = await db.select().from(clinic).where(eq(clinic.id, clinicId));
    expect(row.phone).toBeNull();
  });
});
