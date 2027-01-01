/** Papers from earlier doctor visits: the patient adds them, the booked doctor opens them. */
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, getPool } from "@/db/client";
import { appointment, auditEvent, patientFile, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { MAX_FILES } from "@/lib/file-limits";
import { bookAppointment, cancelAppointment, markMissed } from "../appointments";
import { decideDoctor } from "../admin";
import { grantConsent, withdrawConsent } from "../consent";
import { finishConsultation } from "../consultation";
import {
  addPatientFile,
  countPatientFiles,
  filesForDoctor,
  openDoctorsFile,
  openOwnFile,
  openOwnRecord,
  removePatientFile,
} from "../files";
import { removePatientAccount } from "../removal";
import {
  PASSWORD,
  PDF_BASE64,
  aPatient,
  aSlot,
  anAdmin,
  anApprovedDoctor,
  payFor,
  stopTheClock,
  overlapping,
} from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const PDF = { filename: "Blood report.pdf", data: PDF_BASE64 };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");

async function aConsentingPatient() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

/** A patient with one file, and a doctor they have a visit with in an hour. */
async function aVisitWithFile() {
  const patientId = await aConsentingPatient();
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId, 1);
  const visit = await bookAppointment(patientId, { slotId: slot.id });
  const file = await addPatientFile(patientId, PDF);
  return { patientId, doctorId, visit: visit.id, startsAt: slot.startsAt, file: file.id };
}

const actions = async (action: string) =>
  db.select().from(auditEvent).where(eq(auditEvent.action, action));

describe("adding a file", () => {
  it("keeps it, and the patient's record lists it without its content", async () => {
    const patientId = await aConsentingPatient();
    const added = await addPatientFile(patientId, PDF);
    await addPatientFile(patientId, { filename: "nuskha.jpg", data: JPEG });
    expect(added).toEqual({
      id: expect.any(String),
      name: "Blood report.pdf",
      contentType: "application/pdf",
      sizeBytes: Buffer.from(PDF_BASE64, "base64").length,
      uploadedAt: expect.any(Date),
    });
    expect(await countPatientFiles(patientId)).toBe(2);

    const { files } = await openOwnRecord(patientId, PASSWORD);
    expect(files).toEqual([
      {
        id: expect.any(String),
        name: "nuskha.jpg",
        contentType: "image/jpeg",
        sizeBytes: 7,
        uploadedAt: expect.any(Date),
      },
      {
        id: added.id,
        name: "Blood report.pdf",
        contentType: "application/pdf",
        sizeBytes: Buffer.from(PDF_BASE64, "base64").length,
        uploadedAt: expect.any(Date),
      },
    ]);
  });

  it("stores neither the name nor the content in a readable form", async () => {
    const patientId = await aConsentingPatient();
    await addPatientFile(patientId, PDF);
    const { rows } = await getPool().query<{ name: string; content: Buffer }>(
      "select name, content from patient_file",
    );
    expect(rows[0]!.name).not.toContain("Blood");
    expect(rows[0]!.content.includes("%PDF")).toBe(false);
    const audit = JSON.stringify(await db.select().from(auditEvent));
    expect(audit).toContain("file.added");
    expect(audit).not.toContain("Blood");
  });

  it("takes PDF, JPG and PNG only, judged by the content", async () => {
    const patientId = await aConsentingPatient();
    for (const content of ["<script>alert(1)</script>", ""]) {
      await expect(
        addPatientFile(patientId, {
          filename: "report.pdf",
          data: Buffer.from(content).toString("base64"),
        }),
      ).rejects.toMatchObject({ code: "invalid_document" });
    }
    expect(await countPatientFiles(patientId)).toBe(0);
  });

  it("refuses more than 3 MB", async () => {
    const patientId = await aConsentingPatient();
    const big = Buffer.concat([Buffer.from("%PDF-1.4"), Buffer.alloc(3 * 1024 * 1024)]);
    await expect(
      addPatientFile(patientId, { filename: "a.pdf", data: big.toString("base64") }),
    ).rejects.toMatchObject({ code: "document_too_large", status: 413 });
  });

  it("keeps Urdu names whole, and drops what does not belong in a name", async () => {
    const patientId = await aConsentingPatient();
    const names = [
      "خون کی رپورٹ.pdf",
      "نُسخہ.jpg",
      "می‌خواهم.pdf",
      '<b>"x"/..\\.pdf',
      "𐐀".repeat(200),
    ];
    for (const filename of names) await addPatientFile(patientId, { ...PDF, filename });
    const { files } = await openOwnRecord(patientId, PASSWORD);
    expect(files.map((file) => file.name).reverse()).toEqual([
      "خون کی رپورٹ.pdf",
      "نُسخہ.jpg",
      "می‌خواهم.pdf",
      "bx...pdf",
      "𐐀".repeat(120),
    ]);
  });

  it("needs the patient's permission, like everything else about their health", async () => {
    const patientId = await aPatient();
    await expect(addPatientFile(patientId, PDF)).rejects.toMatchObject({
      code: "consent_required",
    });
    await grantConsent(patientId, { locale: "en" });
    await addPatientFile(patientId, PDF);
    await withdrawConsent(patientId);
    await expect(addPatientFile(patientId, PDF)).rejects.toMatchObject({
      code: "consent_required",
    });
  });

  it("refuses an account that an admin closed", async () => {
    const patientId = await aConsentingPatient();
    await db
      .update(userAccount)
      .set({ active: false })
      .where(eq(userAccount.id, patientId));
    await expect(addPatientFile(patientId, PDF)).rejects.toMatchObject({
      code: "account_disabled",
    });
  });

  it("holds ten files, also when two arrive together", async () => {
    const patientId = await aConsentingPatient();
    for (let i = 1; i < MAX_FILES; i += 1) await addPatientFile(patientId, PDF);
    const results = await overlapping(
      () => addPatientFile(patientId, PDF),
      () => addPatientFile(patientId, PDF),
    );
    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({
      reason: { code: "too_many_files" },
    });
    expect(await countPatientFiles(patientId)).toBe(MAX_FILES);
    // One removed makes room for another.
    const { files } = await openOwnRecord(patientId, PASSWORD);
    await removePatientFile(patientId, files[0]!.id);
    await addPatientFile(patientId, PDF);
  });

  it("stops before all files together fill the server's disk", async () => {
    const patientId = await aConsentingPatient();
    await addPatientFile(patientId, PDF);
    await db.update(patientFile).set({ sizeBytes: 200 * 1024 * 1024 });
    await expect(addPatientFile(await aConsentingPatient(), PDF)).rejects.toMatchObject({
      code: "files_full",
    });
  });

  it("counts the tries, so that one account cannot keep the server busy", async () => {
    stopTheClock();
    const patientId = await aConsentingPatient();
    for (let i = 0; i < 30; i += 1) {
      const { id } = await addPatientFile(patientId, PDF);
      await removePatientFile(patientId, id);
    }
    await expect(addPatientFile(patientId, PDF)).rejects.toMatchObject({
      code: "rate_limited_later",
    });
  });
});

describe("opening files", () => {
  it("is counted, so that one account cannot keep the server busy", async () => {
    stopTheClock();
    const { patientId, doctorId, visit, file } = await aVisitWithFile();
    const { filesPass } = await openOwnRecord(patientId, PASSWORD);
    const late = { code: "rate_limited_later" };
    for (let i = 0; i < 100; i += 1) await openOwnFile(patientId, file, filesPass);
    await expect(openOwnFile(patientId, file, filesPass)).rejects.toMatchObject(late);
    // The doctor has a count of their own.
    for (let i = 0; i < 100; i += 1) await openDoctorsFile(doctorId, visit, file);
    await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject(late);
    expect(await actions("file.viewed")).toHaveLength(200);
  });
});

describe("the patient's own files", () => {
  it("open after the password, and every opening is audited", async () => {
    const { patientId, file } = await aVisitWithFile();
    const { filesPass } = await openOwnRecord(patientId, PASSWORD);
    const opened = await openOwnFile(patientId, file, filesPass);
    expect(opened.contentType).toBe("application/pdf");
    expect(opened.bytes.toString("base64")).toBe(PDF_BASE64);
    expect(await actions("file.viewed")).toMatchObject([
      { actorType: "patient", actorId: patientId, subjectId: file },
    ]);
  });

  it("stay closed without it", async () => {
    const { patientId, file } = await aVisitWithFile();
    await expect(openOwnRecord(patientId, "not-the-password")).rejects.toMatchObject({
      code: "wrong_password",
    });
    const other = await aConsentingPatient();
    const { filesPass } = await openOwnRecord(other, PASSWORD);
    for (const pass of ["", "made up", filesPass]) {
      await expect(openOwnFile(patientId, file, pass)).rejects.toMatchObject({
        code: "password_needed",
      });
    }
    expect(await actions("file.viewed")).toEqual([]);
  });

  it("are no other patient's to open or remove", async () => {
    const { file } = await aVisitWithFile();
    const other = await aConsentingPatient();
    const { files, filesPass } = await openOwnRecord(other, PASSWORD);
    expect(files).toEqual([]);
    for (const id of [file, "not-an-id"]) {
      await expect(openOwnFile(other, id, filesPass)).rejects.toMatchObject({
        code: "not_found",
      });
      await expect(removePatientFile(other, id)).rejects.toMatchObject({
        code: "not_found",
      });
    }
  });

  it("can be removed for good, also after the permission was taken back", async () => {
    const { patientId, doctorId, visit, file } = await aVisitWithFile();
    await withdrawConsent(patientId);
    await removePatientFile(patientId, file);
    expect(await db.select().from(patientFile)).toEqual([]);
    expect(await actions("file.removed")).toMatchObject([
      { actorId: patientId, subjectId: file, metadata: {} },
    ]);
    await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("go with the account", async () => {
    const { patientId } = await aVisitWithFile();
    await removePatientAccount(patientId, PASSWORD);
    expect(await db.select().from(patientFile)).toEqual([]);
    const { rows } = await getPool().query("select key from rate_limit");
    expect(JSON.stringify(rows)).not.toContain(patientId);
  });
});

describe("the doctor of a visit", () => {
  const closed = { code: "not_found" };

  it("sees the files and opens one, which is audited", async () => {
    const { patientId, doctorId, visit, file } = await aVisitWithFile();
    expect(await filesForDoctor(doctorId, visit)).toMatchObject([
      { id: file, name: "Blood report.pdf" },
    ]);
    // Looking at the list opens nothing.
    expect(await actions("file.viewed")).toEqual([]);
    const opened = await openDoctorsFile(doctorId, visit, file);
    expect(opened).toMatchObject({
      name: "Blood report.pdf",
      contentType: "application/pdf",
    });
    expect(opened.bytes.toString("base64")).toBe(PDF_BASE64);
    expect(await actions("file.viewed")).toMatchObject([
      {
        actorType: "doctor",
        actorId: doctorId,
        subjectType: "patient_file",
        subjectId: file,
        metadata: { appointmentId: visit },
      },
    ]);
    // One that the patient adds during the call is there too.
    await addPatientFile(patientId, PDF);
    expect(await filesForDoctor(doctorId, visit)).toHaveLength(2);
  });

  it("is every doctor with an open visit, and no other", async () => {
    const { patientId, visit, file } = await aVisitWithFile();
    const second = await anApprovedDoctor();
    await expect(openDoctorsFile(second, visit, file)).rejects.toMatchObject(closed);
    const slot = await aSlot(second, 48);
    const own = await bookAppointment(patientId, { slotId: slot.id });
    await expect(openDoctorsFile(second, visit, file)).rejects.toMatchObject(closed);
    expect(await filesForDoctor(second, own.id)).toHaveLength(1);
    await openDoctorsFile(second, own.id, file);
  });

  it("cannot reach another patient's file through their own visit", async () => {
    const mine = await aVisitWithFile();
    const other = await aConsentingPatient();
    const theirs = await addPatientFile(other, PDF);
    for (const id of [theirs.id, "not-an-id"]) {
      await expect(openDoctorsFile(mine.doctorId, mine.visit, id)).rejects.toMatchObject(
        closed,
      );
    }
  });

  it("sees nothing before the visit is paid", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    try {
      const { patientId, doctorId, visit, file } = await aVisitWithFile();
      await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject({
        code: "payment_required",
      });
      await payFor(patientId, visit);
      await openDoctorsFile(doctorId, visit, file);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("loses them when the visit is completed", async () => {
    const { doctorId, visit, startsAt, file } = await aVisitWithFile();
    await finishConsultation(doctorId, visit, { notes: "Rest." }, startsAt);
    expect(await filesForDoctor(doctorId, visit)).toBeNull();
    await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject(closed);
  });

  it("sees them in the open visit only, not in an earlier one with the same patient", async () => {
    const { patientId, doctorId, visit, startsAt, file } = await aVisitWithFile();
    const slot = await aSlot(doctorId, 48);
    const next = await bookAppointment(patientId, { slotId: slot.id });
    await finishConsultation(doctorId, visit, { notes: "Rest." }, startsAt);
    expect(await filesForDoctor(doctorId, visit)).toBeNull();
    await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject(closed);
    expect(await filesForDoctor(doctorId, next.id)).toHaveLength(1);
    await openDoctorsFile(doctorId, next.id, file);
  });

  it("loses them when the visit was cancelled, missed, or is long over", async () => {
    const first = await aVisitWithFile();
    const later = new Date(first.startsAt.getTime() + 2 * 60 * 60 * 1000);
    expect(await filesForDoctor(first.doctorId, first.visit, later)).toBeNull();
    await expect(
      openDoctorsFile(first.doctorId, first.visit, first.file, later),
    ).rejects.toMatchObject(closed);
    await cancelAppointment({ id: first.patientId, role: "patient" }, first.visit);
    await expect(
      openDoctorsFile(first.doctorId, first.visit, first.file),
    ).rejects.toMatchObject(closed);

    const second = await aVisitWithFile();
    await db
      .update(appointment)
      .set({ startsAt: sql`now() - interval '40 minutes'` })
      .where(eq(appointment.id, second.visit));
    await markMissed(second.doctorId, second.visit);
    await expect(
      openDoctorsFile(second.doctorId, second.visit, second.file),
    ).rejects.toMatchObject(closed);
  });

  it("loses them when the patient takes the permission back", async () => {
    const { patientId, doctorId, visit, file } = await aVisitWithFile();
    await withdrawConsent(patientId);
    expect(await filesForDoctor(doctorId, visit)).toBeNull();
    await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject(closed);
  });

  it("loses them when an admin suspends the doctor", async () => {
    const { doctorId, visit, file } = await aVisitWithFile();
    await decideDoctor(await anAdmin(), doctorId, "suspended");
    await expect(openDoctorsFile(doctorId, visit, file)).rejects.toMatchObject({
      code: "doctor_not_approved",
    });
  });
});
