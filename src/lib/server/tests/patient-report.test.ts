import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import {
  appointment,
  auditEvent,
  clinic,
  doctor,
  interviewSession,
  patient,
  patientAccount,
  report,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import { listUpcomingAppointments } from "../booking";
import { getPatientReportView } from "../reports";
import type { CurrentPatient } from "../patient-auth";

beforeEach(async () => {
  await resetDatabase();
});

async function seedClinic(name: string): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name }).returning();
  return clinicRow.id;
}

let doctorSeq = 0;

async function seedDoctor(clinicId: string): Promise<string> {
  doctorSeq += 1;
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(doctor)
    .values({
      clinicId,
      email: `dr-${doctorSeq}@report.test`,
      passwordHash,
      displayName: "Dr. Report",
    })
    .returning();
  return row.id;
}

async function seedAccount(email: string, displayName: string): Promise<CurrentPatient> {
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(patientAccount)
    .values({ email, displayName, passwordHash, emailVerifiedAt: new Date() })
    .returning();
  return { id: row.id, email: row.email, displayName: row.displayName };
}

async function seedAppointment(account: CurrentPatient, clinicId: string): Promise<string> {
  const doctorId = await seedDoctor(clinicId);
  const [patientRow] = await db
    .insert(patient)
    .values({ clinicId, accountId: account.id, firstName: account.displayName })
    .returning();
  const [row] = await db
    .insert(appointment)
    .values({
      clinicId,
      doctorId,
      patientId: patientRow.id,
      scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000),
    })
    .returning();
  return row.id;
}

async function seedReport(appointmentId: string): Promise<string> {
  const [session] = await db
    .insert(interviewSession)
    .values({ appointmentId, templateId: "general", status: "completed" })
    .returning();
  const [reportRow] = await db
    .insert(report)
    .values({
      interviewSessionId: session.id,
      status: "ready",
      quality: { verified: 0, unverified: 0, notProvided: 0, total: 0 },
      bankVersion: "test",
    })
    .returning();
  return reportRow.id;
}

/**
 * Phase 7 (cross-links): the dashboard promises "appointments and reports",
 * so the patient needs a path to their own reported history — read-only,
 * gated by the account that owns the appointment, with the same
 * non-diagnostic disclaimer the doctor sees. Nothing is written on a read
 * (report views are not audited today; only assembly and changes are).
 */
describe("getPatientReportView", () => {
  it("returns the report for an appointment the account owns", async () => {
    const clinicId = await seedClinic("Report Clinic");
    const owner = await seedAccount("owner@test.dev", "Report Patient");
    const appointmentId = await seedAppointment(owner, clinicId);
    const reportId = await seedReport(appointmentId);

    const view = await getPatientReportView(owner, reportId);
    expect(view).not.toBeNull();
    expect(view).toMatchObject({
      id: reportId,
      status: "ready",
      disclaimer: expect.stringContaining("not a diagnosis"),
    });
    expect(view!.items).toEqual([]);

    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });

  it("refuses a report belonging to another account", async () => {
    const clinicId = await seedClinic("Report Clinic");
    const owner = await seedAccount("owner@test.dev", "Report Patient");
    const stranger = await seedAccount("stranger@test.dev", "Stranger Patient");
    const appointmentId = await seedAppointment(owner, clinicId);
    const reportId = await seedReport(appointmentId);

    expect(await getPatientReportView(stranger, reportId)).toBeNull();
    expect(await getPatientReportView(owner, "00000000-0000-4000-8000-000000000000")).toBeNull();
  });
});

describe("listUpcomingAppointments report link", () => {
  it("carries the report id only when a report exists", async () => {
    const clinicId = await seedClinic("Report Clinic");
    const account = await seedAccount("owner@test.dev", "Report Patient");
    const readyId = await seedAppointment(account, clinicId);
    const pendingId = await seedAppointment(account, clinicId);
    const reportId = await seedReport(readyId);

    const rows = await listUpcomingAppointments(account);
    expect(rows).toHaveLength(2);
    const byId = new Map(rows.map((row) => [row.appointmentId, row.reportId]));
    expect(byId.get(readyId)).toBe(reportId);
    expect(byId.get(pendingId)).toBeNull();
  });
});
