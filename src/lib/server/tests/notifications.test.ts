import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { resetDatabase } from "@/db/testing";
import {
  listNotifications,
  markNotificationsRead,
  noticeHref,
  notify,
} from "../notifications";
import { aPatient } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const unread = async (userId: string) =>
  (await listNotifications(userId)).filter((n) => !n.readAt).map((n) => n.id);

it("marks only the notices that were shown, and only the person's own", async () => {
  const [mine, other] = [await aPatient(), await aPatient()];
  for (const userId of [mine, mine, other]) {
    await db.transaction((tx) => notify(tx, { userId, kind: "appointment_cancelled" }));
  }
  const [shown, arrivedSince] = await unread(mine);
  const [theirs] = await unread(other);

  await markNotificationsRead(mine, [shown!, theirs!, "not-an-id"]);
  expect(await unread(mine)).toEqual([arrivedSince]);
  expect(await unread(other)).toEqual([theirs]);

  await markNotificationsRead(mine, []);
  expect(await unread(mine)).toEqual([arrivedSince]);
});

describe("where a notice leads", () => {
  const ID = "00000000-0000-4000-8000-000000000001";
  const href = (role: "patient" | "doctor" | "admin", kind: string, appointmentId = ID) =>
    noticeHref(role, { kind, appointmentId });

  it.each([
    "appointment_booked",
    "appointment_paid",
    "appointment_rescheduled",
    "report_attached",
    "report_changed",
  ])("takes a doctor to the visit for %s", (kind) => {
    expect(href("doctor", kind)).toBe(`/appointments/${ID}`);
  });

  it("takes a patient to their visit when it was marked missed, and to the record for a prescription", () => {
    expect(href("patient", "appointment_missed")).toBe(`/appointments/${ID}`);
    expect(href("patient", "prescription_issued")).toBe("/records");
    expect(href("patient", "prescription_withdrawn")).toBe("/records");
  });

  it("takes a patient whose unpaid time went to somebody else to the doctors, to book again", () => {
    expect(href("patient", "appointment_lapsed")).toBe("/doctors");
  });

  it("leaves a cancelled visit, a removed patient and a notice with no visit as plain text", () => {
    for (const role of ["patient", "doctor"] as const) {
      expect(href(role, "appointment_cancelled")).toBeNull();
      expect(href(role, "patient_removed")).toBeNull();
    }
    expect(
      noticeHref("doctor", { kind: "doctor_approved", appointmentId: null }),
    ).toBeNull();
    expect(
      noticeHref("doctor", { kind: "appointment_booked", appointmentId: null }),
    ).toBeNull();
  });

  it("does not link a kind to a page its reader cannot open", () => {
    expect(href("patient", "appointment_booked")).toBeNull();
    expect(href("doctor", "prescription_issued")).toBeNull();
    expect(href("admin", "appointment_booked")).toBeNull();
    expect(href("doctor", "something_new")).toBeNull();
  });
});
