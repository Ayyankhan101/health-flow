/** What a doctor's and an administrator's screens are built from. */
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { appointment, notification, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { encryptString } from "@/lib/crypto";
import { clinicDayKey } from "@/lib/time";
import { login, registerPatient } from "../accounts";
import {
  activityCounts,
  listDoctorApplications,
  listPatients,
  openSearch,
  sealSearch,
  setPatientActive,
} from "../admin";
import {
  adminAppointments,
  bookAppointment,
  cancelAppointment,
  doctorAppointments,
} from "../appointments";
import { doctorDashboard, doctorPatients } from "../dashboard";
import { LIST_LIMIT } from "../limits";
import { reviewReport, appointmentReport } from "../review";
import {
  PASSWORD,
  aPatient,
  aPendingDoctor,
  aSlot,
  anAdmin,
  anApprovedDoctor,
  describeFor,
} from "./fixtures";

/** Noon in Karachi tomorrow, so "today" never changes halfway through a test. */
const NOON = new Date(
  `${clinicDayKey(new Date(Date.now() + 24 * 60 * 60_000))}T12:00:00+05:00`,
);
const hoursFromNoon = (hours: number) =>
  (NOON.getTime() - Date.now()) / 3_600_000 + hours;

async function aVisit(patientId: string, doctorId: string, hours: number) {
  const slot = await aSlot(doctorId, hoursFromNoon(hours));
  return (await bookAppointment(patientId, { slotId: slot.id })).id;
}

const setStatus = (id: string, status: "completed" | "missed") =>
  db.update(appointment).set({ status }).where(eq(appointment.id, id));

beforeEach(async () => {
  await resetDatabase();
});

describe("a doctor's dashboard", () => {
  it("shows today's visits, the next one, and what still needs doing", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient("Amina Khan");
    const ended = await aVisit(patientId, doctorId, -2);
    const running = await aVisit(patientId, doctorId, -0.25);
    const later = await aVisit(patientId, doctorId, 3);
    const tomorrow = await aVisit(patientId, doctorId, 24);
    const called = await aVisit(patientId, doctorId, 5);
    await cancelAppointment({ id: patientId, role: "patient" }, called);
    await describeFor(patientId, later);
    await describeFor(patientId, tomorrow);
    const { version } = await appointmentReport(doctorId, tomorrow);
    await reviewReport(doctorId, tomorrow, {}, {}, version);

    const shown = await doctorDashboard(doctorId, NOON);
    const ids = (rows: { id: string }[]) => rows.map((row) => row.id);
    expect(shown.next?.id).toBe(running);
    expect(ids(shown.today)).toEqual([running, later]);
    expect(ids(shown.toReview)).toEqual([later]);
    expect(ids(shown.toClose)).toEqual([ended]);
    expect(shown.coming).toBe(3);
    // The card and the list it links to count the same: every confirmed visit.
    expect(shown.confirmed).toBe(4);
    expect(
      (await doctorAppointments(doctorId, { status: "confirmed" }, NOON)).length,
    ).toBe(shown.confirmed);
    // The cancelled time is free again.
    expect(shown.freeTimes).toBe(1);
  });

  it("still names a visit to close behind more coming ones than a list holds", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const ended = await aVisit(patientId, doctorId, -2);
    await db.insert(appointment).values(
      Array.from({ length: LIST_LIMIT + 1 }, (_, index) => ({
        patientId,
        doctorId,
        startsAt: new Date(NOON.getTime() + (index + 1) * 3_600_000),
        durationMinutes: 30,
      })),
    );
    const shown = await doctorDashboard(doctorId, NOON);
    expect(shown.toClose.map((row) => row.id)).toEqual([ended]);
    expect(shown.coming).toBe(LIST_LIMIT + 1);
    expect(await doctorAppointments(doctorId, {}, NOON)).toHaveLength(LIST_LIMIT);
  });

  it("holds nothing of another doctor's", async () => {
    const mine = await anApprovedDoctor();
    const other = await anApprovedDoctor();
    await aVisit(await aPatient(), other, 1);
    expect(await doctorDashboard(mine, NOON)).toEqual({
      today: [],
      next: null,
      toReview: [],
      toClose: [],
      coming: 0,
      confirmed: 0,
      freeTimes: 0,
    });
    expect(await doctorPatients(mine, NOON)).toEqual([]);
  });

  it("is closed to a doctor who is not approved", async () => {
    const doctorId = await aPendingDoctor();
    const refused = { code: "doctor_not_approved" };
    await expect(doctorDashboard(doctorId, NOON)).rejects.toMatchObject(refused);
    await expect(doctorPatients(doctorId, NOON)).rejects.toMatchObject(refused);
  });
});

describe("a doctor's patients", () => {
  it("are the ones with a visit that stands, each listed once", async () => {
    const doctorId = await anApprovedDoctor();
    const regular = await aPatient("Bilal Regular");
    const first = await aVisit(regular, doctorId, -5);
    const second = await aVisit(regular, doctorId, -3);
    await setStatus(first, "completed");
    await setStatus(second, "completed");
    const next = await aVisit(regular, doctorId, 4);
    const missed = await aVisit(await aPatient("Never Came"), doctorId, -1);
    await setStatus(missed, "missed");
    const gone = await aPatient("Changed Mind");
    const cancelled = await aVisit(gone, doctorId, 6);
    await cancelAppointment({ id: gone, role: "patient" }, cancelled);

    const at = async (id: string) =>
      (await db.select().from(appointment).where(eq(appointment.id, id)))[0]!.startsAt;
    expect(await doctorPatients(doctorId, NOON)).toEqual([
      {
        id: regular,
        name: "Bilal Regular",
        completed: 2,
        lastVisit: await at(second),
        nextVisit: await at(next),
      },
    ]);
  });
});

describe("an administrator's lists", () => {
  it("find a patient by part of a name, or by a whole e-mail or mobile", async () => {
    await registerPatient({
      fullName: "Zarmina Quraishi",
      email: "zarmina@example.test",
      mobile: "0300 1234567",
      password: PASSWORD,
      locale: "en",
    });
    await aPatient("Somebody Else");
    for (const q of ["quraish", " Zarmina@Example.test ", "0300-1234567"]) {
      expect(
        (await listPatients({ q })).map((row) => row.name),
        q,
      ).toEqual(["Zarmina Quraishi"]);
    }
    // Part of a contact finds nobody, so the search cannot be used to guess one.
    for (const q of ["zarmina@", "1234567", "nobody"]) {
      expect(await listPatients({ q }), q).toEqual([]);
    }
    expect(await listPatients()).toHaveLength(2);
  });

  it("keep a search for a patient unreadable in the address", () => {
    const address = sealSearch("zarmina@example.test");
    expect(address).not.toContain("zarmina");
    expect(openSearch(address)).toBe("zarmina@example.test");
    // Nor can the address be used to open something else that is encrypted.
    for (const other of [encryptString("a stored name"), "zarmina", "", undefined]) {
      expect(openSearch(other)).toBe("");
    }
  });

  it("show a patient's contact details masked", async () => {
    await registerPatient({
      fullName: "Zarmina Quraishi",
      email: "zarmina@example.test",
      mobile: "0300 1234567",
      password: PASSWORD,
      locale: "en",
    });
    expect((await listPatients())[0]).toMatchObject({
      email: "z•••@example.test",
      mobile: "•••4567",
    });
  });

  it("filter patients by whether the account is active", async () => {
    const adminId = await anAdmin();
    const off = await aPatient("Switched Off");
    await aPatient("Still Here");
    await setPatientActive(adminId, off, false);
    const names = async (active?: boolean) =>
      (await listPatients({ active })).map((row) => row.name).sort();
    expect(await names(false)).toEqual(["Switched Off"]);
    expect(await names(true)).toEqual(["Still Here"]);
    expect(await names()).toEqual(["Still Here", "Switched Off"]);
  });

  it("find a doctor by name, city or registration number, and by standing", async () => {
    await anApprovedDoctor({ fullName: "Dr Gulalai", city: "Swat" });
    await aPendingDoctor({ fullName: "Dr Waiting", registrationNumber: "PMDC-77" });
    const names = async (filter: Parameters<typeof listDoctorApplications>[0]) =>
      (await listDoctorApplications(filter)).map((row) => row.name);
    expect(await names({ q: "gulal" })).toEqual(["Dr Gulalai"]);
    expect(await names({ q: "swat" })).toEqual(["Dr Gulalai"]);
    expect(await names({ q: "pmdc-77" })).toEqual(["Dr Waiting"]);
    expect(await names({ status: "pending" })).toEqual(["Dr Waiting"]);
    expect(await names({ status: "pending", q: "gulal" })).toEqual([]);
  });

  it("filter appointments by status and by the day in Pakistan", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    // 23:30 in Karachi is still that day there, though it is already evening in UTC.
    const late = await aVisit(patientId, doctorId, 11.5);
    const nextDay = await aVisit(patientId, doctorId, 12.5);
    await setStatus(nextDay, "completed");
    const ids = async (filter: Parameters<typeof adminAppointments>[0]) =>
      (await adminAppointments(filter)).map((row) => row.id);
    const day = clinicDayKey(NOON);
    expect(await ids({ day })).toEqual([late]);
    expect(await ids({ status: "completed" })).toEqual([nextDay]);
    expect(await ids({ status: "completed", day })).toEqual([]);
    expect(await ids({})).toEqual([nextDay, late]);
  });

  it("count what is waiting, and today's visits", async () => {
    const doctorId = await anApprovedDoctor();
    await aPendingDoctor();
    const patientId = await aPatient();
    await aVisit(patientId, doctorId, 1);
    await aVisit(patientId, doctorId, 24);
    await setPatientActive(await anAdmin(), await aPatient(), false);
    // A cancelled visit is in the list the card links to, so it is in the card.
    const cancelledToday = await aVisit(await aPatient(), doctorId, 2);
    await db
      .update(appointment)
      .set({ status: "cancelled" })
      .where(eq(appointment.id, cancelledToday));
    expect((await adminAppointments({ day: clinicDayKey(NOON) })).length).toBe(
      (await activityCounts(NOON)).today,
    );
    expect(await activityCounts(NOON)).toMatchObject({
      patients: 3,
      deactivatedPatients: 1,
      approvedDoctors: 1,
      pendingDoctors: 1,
      today: 2,
      confirmed: 2,
    });
  });
});

describe("deactivating a patient", () => {
  it("cancels their coming visits, tells the doctor and frees the time", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId, 24);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await db.delete(notification);

    await setPatientActive(await anAdmin(), patientId, false);

    const [row] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(row!.status).toBe("cancelled");
    expect(
      await db.select().from(notification).where(eq(notification.userId, doctorId)),
    ).toMatchObject([{ kind: "appointment_cancelled", appointmentId: id }]);
    await bookAppointment(await aPatient(), { slotId: slot.id });
  });

  it("leaves visits alone when the account is switched back on", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const id = await aVisit(patientId, doctorId, 24);
    await setPatientActive(await anAdmin(), patientId, true);
    const [row] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(row!.status).toBe("confirmed");
    const [account] = await db
      .select()
      .from(userAccount)
      .where(eq(userAccount.id, patientId));
    await login({ identifier: account!.email!, password: PASSWORD });
  });
});
