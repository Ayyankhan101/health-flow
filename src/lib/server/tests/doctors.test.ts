import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, getPool } from "@/db/client";
import { auditEvent, doctorDocument, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { login, sessionUser } from "../accounts";
import {
  decideDoctor,
  listDoctorApplications,
  readDoctorDocument,
  setPatientActive,
  verificationReason,
} from "../admin";
import {
  addDoctorDocument,
  addSlots,
  freeSlots,
  listDoctors,
  removeSlot,
  updateDoctorProfile,
} from "../doctors";
import { listNotifications } from "../notifications";
import {
  PASSWORD,
  PDF_BASE64,
  aPatient,
  aPendingDoctor,
  aSlot,
  anAdmin,
  anApprovedDoctor,
  hoursFromNow,
} from "./fixtures";

/** Starts `work` while an approval holds the profile row, then lets both finish. */
async function whileBeingApproved(doctorId: string, work: () => Promise<void>) {
  const admin = await getPool().connect();
  try {
    await admin.query("begin");
    await admin.query(
      "update doctor_profile set status = 'approved' where user_id = $1",
      [doctorId],
    );
    const running = work();
    running.catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 300));
    await admin.query("commit");
    // Wrapped, so that awaiting this function does not await the work too.
    return { running };
  } finally {
    admin.release();
  }
}

beforeEach(async () => {
  await resetDatabase();
});

describe("doctor verification", () => {
  it("shows only approved doctors to patients", async () => {
    const doctorId = await aPendingDoctor();
    expect(await listDoctors()).toEqual([]);

    await addDoctorDocument(doctorId, {
      filename: "certificate.pdf",
      contentType: "application/pdf",
      data: PDF_BASE64,
    });
    const adminId = await anAdmin();
    await decideDoctor(adminId, doctorId, "approved");
    expect((await listDoctors()).map((doctor) => doctor.id)).toEqual([doctorId]);

    await decideDoctor(adminId, doctorId, "suspended", "Licence expired");
    expect(await listDoctors()).toEqual([]);
    expect((await listNotifications(doctorId)).map((n) => n.kind)).toEqual([
      "doctor_suspended",
      "doctor_approved",
    ]);
  });

  it("will not approve a doctor who sent no document", async () => {
    const doctorId = await aPendingDoctor();
    await expect(
      decideDoctor(await anAdmin(), doctorId, "approved"),
    ).rejects.toMatchObject({
      code: "documents_required",
    });
  });

  it("keeps documents encrypted, and records who opened one", async () => {
    const doctorId = await aPendingDoctor();
    await addDoctorDocument(doctorId, {
      filename: "certificate.pdf",
      contentType: "application/pdf",
      data: PDF_BASE64,
    });
    const [stored] = await db.select().from(doctorDocument);
    expect(stored!.contentCipher).not.toContain(PDF_BASE64);

    const [application] = await listDoctorApplications();
    const adminId = await anAdmin();
    const file = await readDoctorDocument(adminId, application!.documents[0]!.id);
    expect(file.bytes.toString("base64")).toBe(PDF_BASE64);
    expect((await db.select().from(auditEvent)).map((e) => e.action)).toContain(
      "doctor.document_viewed",
    );
  });

  it("accepts only PDF, JPEG and PNG, judged by the content", async () => {
    const doctorId = await aPendingDoctor();
    await expect(
      addDoctorDocument(doctorId, {
        filename: "certificate.pdf",
        contentType: "application/pdf",
        data: Buffer.from("<script>alert(1)</script>").toString("base64"),
      }),
    ).rejects.toMatchObject({ code: "invalid_document" });
  });

  it("sends a corrected rejected application back for review", async () => {
    const doctorId = await aPendingDoctor();
    await decideDoctor(await anAdmin(), doctorId, "rejected", "Unreadable scan");
    await updateDoctorProfile(doctorId, { qualifications: "MBBS, FCPS" });
    const [application] = await listDoctorApplications();
    expect(application!.status).toBe("pending");
    expect(application!.qualifications).toBe("MBBS, FCPS");
  });

  it("tells the doctor why they were rejected or suspended, while that stands", async () => {
    const doctorId = await aPendingDoctor();
    const adminId = await anAdmin();
    expect(await verificationReason(doctorId)).toBeNull();

    await decideDoctor(adminId, doctorId, "rejected", " Unreadable scan ");
    expect(await verificationReason(doctorId)).toBe("Unreadable scan");

    await updateDoctorProfile(doctorId, { qualifications: "MBBS, FCPS" });
    expect(await verificationReason(doctorId)).toBeNull();

    await decideDoctor(adminId, doctorId, "rejected");
    expect(await verificationReason(doctorId)).toBeNull();

    const approved = await anApprovedDoctor();
    await decideDoctor(adminId, approved, "suspended", "Licence expired");
    expect(await verificationReason(approved)).toBe("Licence expired");
  });

  it("sends a rejected doctor back for review when they upload a document", async () => {
    const doctorId = await aPendingDoctor();
    await decideDoctor(await anAdmin(), doctorId, "rejected", "Unreadable scan");
    await addDoctorDocument(doctorId, {
      filename: "clearer.pdf",
      contentType: "application/pdf",
      data: PDF_BASE64,
    });
    const [application] = await listDoctorApplications();
    expect(application!.status).toBe("pending");
    const added = (await db.select().from(auditEvent)).find(
      (event) => event.action === "doctor.document_added",
    );
    expect(added!.metadata).toMatchObject({ from: "rejected", to: "pending" });
  });

  it("leaves a suspended doctor suspended when they upload a document", async () => {
    const doctorId = await anApprovedDoctor();
    await decideDoctor(await anAdmin(), doctorId, "suspended", "Licence expired");
    await addDoctorDocument(doctorId, {
      filename: "renewal.pdf",
      contentType: "application/pdf",
      data: PDF_BASE64,
    });
    const [application] = await listDoctorApplications();
    expect(application!.status).toBe("suspended");
  });

  it("does not let a profile save that overlaps an approval undo it", async () => {
    const doctorId = await aPendingDoctor();
    await decideDoctor(await anAdmin(), doctorId, "rejected");

    const { running: save } = await whileBeingApproved(doctorId, () =>
      updateDoctorProfile(doctorId, { languages: "Pashto" }),
    );
    await save;
    const [application] = await listDoctorApplications();
    expect(application!.status).toBe("approved");
  });

  it("does not let an overlapping save change a field just verified", async () => {
    const doctorId = await aPendingDoctor();

    const { running: save } = await whileBeingApproved(doctorId, () =>
      updateDoctorProfile(doctorId, { specialty: "Cardiologist" }),
    );
    await expect(save).rejects.toMatchObject({ code: "verified_field_locked" });
  });

  it("does not let an approved doctor change what was verified", async () => {
    const doctorId = await anApprovedDoctor();
    await expect(
      updateDoctorProfile(doctorId, { specialty: "Cardiologist" }),
    ).rejects.toMatchObject({ code: "verified_field_locked" });
    await updateDoctorProfile(doctorId, { languages: "Pashto" });
    expect((await listDoctors())[0]!.languages).toBe("Pashto");
  });
});

describe("a decision made on a page that is out of date", () => {
  const upload = (doctorId: string) =>
    addDoctorDocument(doctorId, {
      filename: "certificate.pdf",
      contentType: "application/pdf",
      data: PDF_BASE64,
    });
  const seenOf = async (doctorId: string) =>
    (await listDoctorApplications()).find((row) => row.id === doctorId)!.seen;

  it("applies a decision made on the state the page showed", async () => {
    const doctorId = await aPendingDoctor();
    await upload(doctorId);
    await decideDoctor(
      await anAdmin(),
      doctorId,
      "approved",
      undefined,
      await seenOf(doctorId),
    );
    expect((await listDoctors()).map((doctor) => doctor.id)).toEqual([doctorId]);
  });

  it("refuses with 409 when another admin decided in between", async () => {
    const doctorId = await aPendingDoctor();
    await upload(doctorId);
    const seen = await seenOf(doctorId);
    await decideDoctor(await anAdmin(), doctorId, "approved", undefined, seen);
    await expect(
      decideDoctor(await anAdmin(), doctorId, "rejected", "Late", seen),
    ).rejects.toMatchObject({ code: "doctor_changed", status: 409 });
    expect((await listDoctors()).map((doctor) => doctor.id)).toEqual([doctorId]);
  });

  it.each([
    ["a document was added", (id: string) => upload(id)],
    [
      "the qualifications changed",
      (id: string) => updateDoctorProfile(id, { qualifications: "MBBS, FCPS" }),
    ],
    [
      "the specialty changed",
      (id: string) => updateDoctorProfile(id, { specialty: "Dermatologist" }),
    ],
    [
      "the registration number changed",
      (id: string) => updateDoctorProfile(id, { registrationNumber: "PMDC-NEW" }),
    ],
  ])("refuses when %s after the page was made", async (_what, change) => {
    const doctorId = await aPendingDoctor();
    await upload(doctorId);
    const seen = await seenOf(doctorId);
    await change(doctorId);
    await expect(
      decideDoctor(await anAdmin(), doctorId, "approved", undefined, seen),
    ).rejects.toMatchObject({ code: "doctor_changed", status: 409 });
    expect(await listDoctors()).toEqual([]);
  });

  it("refuses a decision that carries no state at all", async () => {
    const doctorId = await aPendingDoctor();
    await upload(doctorId);
    await expect(
      decideDoctor(await anAdmin(), doctorId, "approved", undefined, ""),
    ).rejects.toMatchObject({ code: "doctor_changed" });
  });

  it("allows only the changes the doctors page offers", async () => {
    const admin = await anAdmin();
    const approve = async (id: string) => decideDoctor(admin, id, "approved");
    const refused = (id: string, decision: "approved" | "rejected" | "suspended") =>
      expect(decideDoctor(admin, id, decision)).rejects.toMatchObject({
        code: "invalid_decision",
        status: 409,
      });

    const pending = await aPendingDoctor();
    await upload(pending);
    await refused(pending, "suspended");

    await approve(pending);
    await refused(pending, "approved");
    await refused(pending, "rejected");

    await decideDoctor(admin, pending, "suspended", "Licence expired");
    await refused(pending, "suspended");
    await refused(pending, "rejected");
    await approve(pending);

    const rejected = await aPendingDoctor();
    await upload(rejected);
    await decideDoctor(admin, rejected, "rejected", "Unreadable scan");
    await refused(rejected, "rejected");
    await refused(rejected, "suspended");
    await approve(rejected);
  });
});

describe("correcting the name and the registration number", () => {
  const nameOf = async (id: string) =>
    (await db.select().from(userAccount).where(eq(userAccount.id, id)))[0]!.fullName;

  it("lets a pending or rejected doctor correct both, and sends a rejected one back for review", async () => {
    const pending = await aPendingDoctor({ registrationNumber: "PMDC-1" });
    await updateDoctorProfile(pending, {
      fullName: " Dr Corrected ",
      registrationNumber: " PMDC-2 ",
    });
    expect(await nameOf(pending)).toBe("Dr Corrected");

    const rejected = await aPendingDoctor();
    await decideDoctor(await anAdmin(), rejected, "rejected", "Wrong number");
    await updateDoctorProfile(rejected, { registrationNumber: "PMDC-3" });
    const found = (await listDoctorApplications()).filter((row) =>
      [pending, rejected].includes(row.id),
    );
    expect(found.map((row) => [row.registrationNumber, row.status]).sort()).toEqual([
      ["PMDC-2", "pending"],
      ["PMDC-3", "pending"],
    ]);
  });

  it("locks both once the doctor is approved, as it locks the specialty", async () => {
    const doctorId = await anApprovedDoctor({ registrationNumber: "PMDC-9" });
    await expect(
      updateDoctorProfile(doctorId, { registrationNumber: "PMDC-10" }),
    ).rejects.toMatchObject({ code: "verified_field_locked" });
    await expect(
      updateDoctorProfile(doctorId, { fullName: "Someone Else" }),
    ).rejects.toMatchObject({ code: "verified_field_locked" });
    // Saying what is already there changes nothing.
    await updateDoctorProfile(doctorId, { registrationNumber: "PMDC-9", city: "Lahore" });
  });

  it("refuses a number another doctor has, with the code the registration form uses", async () => {
    await aPendingDoctor({ registrationNumber: "PMDC-5" });
    const second = await aPendingDoctor({ registrationNumber: "PMDC-6" });
    await expect(
      updateDoctorProfile(second, { registrationNumber: "PMDC-5" }),
    ).rejects.toMatchObject({ code: "duplicate_registration_number", status: 409 });
  });

  it("refuses an empty name or number", async () => {
    const doctorId = await aPendingDoctor();
    await expect(updateDoctorProfile(doctorId, { fullName: " " })).rejects.toMatchObject({
      code: "invalid_name",
    });
    await expect(
      updateDoctorProfile(doctorId, { registrationNumber: "" }),
    ).rejects.toMatchObject({ code: "invalid_registration_number" });
  });
});

describe("doctor directory", () => {
  it("filters by text, city and gender, and shows the next free time", async () => {
    const first = await anApprovedDoctor({ specialty: "Dermatologist", city: "Lahore" });
    await anApprovedDoctor({ gender: "male" });
    const slot = await aSlot(first, 30);

    const byText = await listDoctors({ q: "dermat" });
    expect(byText.map((doctor) => doctor.id)).toEqual([first]);
    expect(byText[0]!.nextSlot?.toISOString()).toBe(slot.startsAt.toISOString());
    expect((await listDoctors({ city: "Peshawar" })).map((d) => d.gender)).toEqual([
      "male",
    ]);
    expect(await listDoctors({ gender: "female", city: "Peshawar" })).toEqual([]);
  });
});

describe("availability", () => {
  it("opens several back-to-back times and refuses overlaps and the past", async () => {
    const doctorId = await anApprovedDoctor();
    const startsAt = hoursFromNow(48);
    const made = await addSlots(doctorId, { startsAt, durationMinutes: 30, count: 3 });
    expect(made).toHaveLength(3);
    expect(await freeSlots(doctorId)).toHaveLength(3);

    await expect(
      addSlots(doctorId, {
        startsAt: new Date(startsAt.getTime() + 15 * 60 * 1000),
        durationMinutes: 30,
      }),
    ).rejects.toMatchObject({ code: "slot_overlap" });
    await expect(
      addSlots(doctorId, { startsAt: hoursFromNow(-1), durationMinutes: 30 }),
    ).rejects.toMatchObject({ code: "slot_in_past" });
  });

  it("is closed to a doctor who is not approved", async () => {
    const doctorId = await aPendingDoctor();
    await expect(
      addSlots(doctorId, { startsAt: hoursFromNow(5), durationMinutes: 30 }),
    ).rejects.toMatchObject({ code: "doctor_not_approved" });
  });

  it("lets only its owner remove a time", async () => {
    const owner = await anApprovedDoctor();
    const other = await anApprovedDoctor();
    const slot = await aSlot(owner);
    await expect(removeSlot(other, slot.id)).rejects.toMatchObject({ code: "not_found" });
    await removeSlot(owner, slot.id);
    expect(await freeSlots(owner)).toEqual([]);
  });
});

describe("account control", () => {
  it("lets an admin deactivate and reactivate a patient, ending their session", async () => {
    await aPatient();
    const adminId = await anAdmin();
    const patientId = await aPatient();
    const [patient] = await db
      .select()
      .from(userAccount)
      .where(eq(userAccount.id, patientId));
    const { token } = await login({ identifier: patient!.email!, password: PASSWORD });

    await setPatientActive(adminId, patientId, false);
    expect(await sessionUser(token)).toBeNull();
    await setPatientActive(adminId, patientId, true);
    await expect(
      login({ identifier: patient!.email!, password: PASSWORD }),
    ).resolves.toBeTruthy();
  });

  it("cannot be used on an admin or a doctor", async () => {
    const adminId = await anAdmin();
    const doctorId = await aPendingDoctor();
    await expect(setPatientActive(adminId, adminId, false)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(setPatientActive(adminId, doctorId, false)).rejects.toMatchObject({
      code: "not_found",
    });
  });
});
