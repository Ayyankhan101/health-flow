import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent, prescription, symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { bookAppointment, cancelAppointment, doctorAppointments } from "../appointments";
import { callAccess, readSignals, sendSignal } from "../call";
import { grantConsent } from "../consent";
import { finishConsultation, reissuePrescription } from "../consultation";
import { startIntake } from "../intake";
import { listNotifications } from "../notifications";
import { canReadHistory, healthRecord, patientHistory } from "../records";
import { saveReport } from "../reports";
import { auditVisitRead, reviewReport } from "../review";
import { aPatient, aSlot, anApprovedDoctor } from "./fixtures";

const MINUTE = 60_000;
const ITEM = {
  medicine: "Test syrup",
  dose: "5 ml",
  frequency: "twice a day",
  duration: "3 days",
};

beforeEach(async () => {
  await resetDatabase();
});

async function aBooking() {
  const patientId = await aPatient("Amina Khan");
  const doctorId = await anApprovedDoctor({
    fullName: "Dr Bilal",
    registrationNumber: "PMDC-7",
  });
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(patientId, {
    description:
      "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.",
    locale: "en",
  });
  await saveReport(patientId, draft.submissionId, {});
  const slot = await aSlot(doctorId);
  const { id } = await bookAppointment(patientId, {
    slotId: slot.id,
    submissionId: draft.submissionId,
  });
  const at = (minutes: number) => new Date(slot.startsAt.getTime() + minutes * MINUTE);
  return {
    id,
    patientId,
    doctorId,
    at,
    patient: { id: patientId, role: "patient" as const },
    doctor: { id: doctorId, role: "doctor" as const },
  };
}

describe("video call", () => {
  it("opens only to the two parties, around the booked time", async () => {
    const { id, patient, at } = await aBooking();
    await expect(callAccess(patient, id, at(-11))).rejects.toMatchObject({
      code: "too_early",
    });
    await expect(callAccess(patient, id, at(61))).rejects.toMatchObject({
      code: "call_over",
    });
    expect((await callAccess(patient, id, at(0))).peerName).toBe("Dr Bilal");
    await expect(
      callAccess({ id: await aPatient(), role: "patient" }, id, at(0)),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("says a finished visit is finished, not just that the call is not allowed", async () => {
    const { id, patient, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    await finishConsultation(doctorId, id, { notes: "Seen." }, at(20));
    await expect(callAccess(patient, id, at(21))).rejects.toMatchObject({
      code: "visit_completed",
    });
  });

  it("says a cancelled visit is cancelled", async () => {
    const { id, patient, doctor, at } = await aBooking();
    await cancelAppointment(doctor, id, at(-60));
    await expect(callAccess(patient, id, at(0))).rejects.toMatchObject({
      code: "visit_cancelled",
    });
  });

  it("asks the doctor to review the report before joining", async () => {
    const { id, doctor, doctorId, at } = await aBooking();
    await expect(callAccess(doctor, id, at(0))).rejects.toMatchObject({
      code: "report_not_reviewed",
    });
    await reviewReport(doctorId, id, {});
    expect((await callAccess(doctor, id, at(0))).peerName).toBe("Amina Khan");
  });

  it("passes each side only the other side's signals", async () => {
    const { id, patient, doctor, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    await sendSignal(patient, id, { kind: "offer", payload: { sdp: "x" } }, at(0));

    expect(await readSignals(patient, id, 0, at(0))).toEqual([]);
    const [offer] = await readSignals(doctor, id, 0, at(0));
    expect(offer).toMatchObject({ kind: "offer", payload: { sdp: "x" } });
    expect(await readSignals(doctor, id, offer!.id, at(0))).toEqual([]);
    await expect(
      sendSignal(patient, id, { kind: "shout", payload: {} }, at(0)),
    ).rejects.toMatchObject({ code: "invalid_signal" });
  });

  it("gives a relay login on joining, and at no other time", async () => {
    const { id, patient, doctor, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    const relay = [{ urls: ["turn:relay.example:1"], username: "u", credential: "c" }];
    const fetchMock = vi.fn(async () => Response.json({ iceServers: relay }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("CLOUDFLARE_TURN_KEY_ID", "key-1");
    vi.stubEnv("CLOUDFLARE_TURN_API_TOKEN", "token-1");
    try {
      const joined = await sendSignal(patient, id, { kind: "join" }, at(0));
      expect(joined).toEqual({ id: expect.any(Number), iceServers: relay });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Looking and talking ask for none: a page looks every second and a half.
      expect(await callAccess(doctor, id, at(0))).not.toHaveProperty("iceServers");
      await readSignals(doctor, id, 0, at(0));
      const sent = await sendSignal(doctor, id, { kind: "offer" }, at(0));
      expect(sent).toEqual({ id: expect.any(Number) });
      // Somebody who may not join costs nothing either.
      await expect(
        sendSignal(patient, id, { kind: "join" }, at(61)),
      ).rejects.toMatchObject({ code: "call_over" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("lets a person join ten times a minute, whoever keeps pressing", async () => {
    const { id, patient, at } = await aBooking();
    for (let time = 0; time < 10; time += 1) {
      await sendSignal(patient, id, { kind: "join" }, at(0));
    }
    await expect(sendSignal(patient, id, { kind: "join" }, at(0))).rejects.toMatchObject({
      code: "rate_limited",
    });
    // The call that goes on is not touched by that.
    await sendSignal(patient, id, { kind: "answer" }, at(0));
  });
});

describe("finishing a consultation", () => {
  it("cannot happen before the time or before the report is reviewed", async () => {
    const { id, doctorId, at } = await aBooking();
    const input = { notes: "Seen." };
    await expect(finishConsultation(doctorId, id, input, at(0))).rejects.toMatchObject({
      code: "report_not_reviewed",
    });
    await reviewReport(doctorId, id, {});
    // Not "too_early": that is the call's text, and this is about writing notes.
    await expect(finishConsultation(doctorId, id, input, at(-60))).rejects.toMatchObject({
      code: "too_early_for_notes",
    });
  });

  it("puts the report, notes and prescription on the patient's record", async () => {
    const { id, patientId, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    const before = await healthRecord(patientId);
    expect(before.appointments).toHaveLength(1);
    expect(before.appointments[0]).toMatchObject({
      appointmentId: id,
      status: "confirmed",
      note: null,
      prescription: null,
    });

    await finishConsultation(
      doctorId,
      id,
      { notes: "Chest clear.", followUp: "Return if worse.", prescription: [ITEM] },
      at(20),
    );

    const [entry] = (await healthRecord(patientId)).appointments;
    expect(entry).toMatchObject({
      appointmentId: id,
      status: "completed",
      doctorName: "Dr Bilal",
      registrationNumber: "PMDC-7",
      patientName: "Amina Khan",
      note: { notes: "Chest clear.", followUp: "Return if worse." },
      prescription: { version: 1, items: [ITEM] },
    });
    expect(entry!.report?.originalWords[0]).toContain("cough");
    expect((await listNotifications(patientId)).map((n) => n.kind)).toContain(
      "prescription_issued",
    );
    const [stored] = await db.select().from(prescription);
    expect(stored!.contentCipher).not.toContain("Test syrup");
  });

  it("rejects a prescription line with a part missing", async () => {
    const { id, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    await expect(
      finishConsultation(
        doctorId,
        id,
        { notes: "Seen.", prescription: [{ ...ITEM, dose: " " }] },
        at(20),
      ),
    ).rejects.toMatchObject({ code: "invalid_prescription" });
  });

  it("corrects a prescription by adding a version, never by rewriting", async () => {
    const { id, patientId, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    await finishConsultation(
      doctorId,
      id,
      { notes: "Seen.", prescription: [ITEM] },
      at(20),
    );
    await reissuePrescription(doctorId, id, [{ ...ITEM, dose: "10 ml" }]);

    const [entry] = (await healthRecord(patientId)).appointments;
    expect(entry!.prescription).toMatchObject({ version: 2, items: [{ dose: "10 ml" }] });
    expect(await db.select().from(prescription)).toHaveLength(2);
  });

  it("withdraws a prescription as a new version with no medicines", async () => {
    const { id, patientId, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    await finishConsultation(
      doctorId,
      id,
      { notes: "Seen.", prescription: [ITEM] },
      at(20),
    );
    await reissuePrescription(doctorId, id, []);

    const [entry] = (await healthRecord(patientId)).appointments;
    expect(entry!.prescription).toMatchObject({ version: 2, items: [] });
    expect(await db.select().from(prescription)).toHaveLength(2);
    // The patient is not told that a prescription was issued a second time.
    const kinds = (await listNotifications(patientId)).map((n) => n.kind);
    expect(kinds.filter((kind) => kind === "prescription_issued")).toHaveLength(1);
    expect(kinds).toContain("prescription_withdrawn");
    const actions = (await db.select().from(auditEvent)).map((event) => event.action);
    expect(actions).toContain("prescription.withdrawn");

    // A new list after a withdrawal is an ordinary new version.
    await reissuePrescription(doctorId, id, [ITEM]);
    const [again] = (await healthRecord(patientId)).appointments;
    expect(again!.prescription).toMatchObject({ version: 3, items: [ITEM] });
  });

  it("refuses to withdraw what was never issued, or what is already withdrawn", async () => {
    const { id, doctorId, at } = await aBooking();
    await reviewReport(doctorId, id, {});
    await finishConsultation(doctorId, id, { notes: "Seen." }, at(20));
    await expect(reissuePrescription(doctorId, id, [])).rejects.toMatchObject({
      code: "invalid_prescription",
    });

    await reissuePrescription(doctorId, id, [ITEM]);
    await reissuePrescription(doctorId, id, []);
    await expect(reissuePrescription(doctorId, id, [])).rejects.toMatchObject({
      code: "invalid_prescription",
    });
    expect(await db.select().from(prescription)).toHaveLength(2);
  });

  it("shows a patient's history only to a doctor who holds an appointment with them", async () => {
    const { patientId, doctorId } = await aBooking();
    expect((await patientHistory(doctorId, patientId)).patient.fullName).toBe(
      "Amina Khan",
    );
    await expect(
      patientHistory(await anApprovedDoctor(), patientId),
    ).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("the doctor's visit page", () => {
  it("records the read even when no report is attached", async () => {
    const { id, doctorId } = await aBooking();
    await auditVisitRead(doctorId, id);
    const events = await db.select().from(auditEvent);
    expect(events).toContainEqual(
      expect.objectContaining({
        action: "record.viewed",
        actorId: doctorId,
        subjectType: "appointment",
        subjectId: id,
      }),
    );
  });

  it("offers the history only while the doctor may read it", async () => {
    const { id, patientId, doctorId } = await aBooking();
    expect(await canReadHistory(doctorId, patientId)).toBe(true);
    await db.update(appointment).set({ status: "missed" }).where(eq(appointment.id, id));
    expect(await canReadHistory(doctorId, patientId)).toBe(false);
  });
});

describe("the warning flag in the doctor's appointment list", () => {
  const reads = async () =>
    (await db.select().from(auditEvent)).filter(
      (event) => event.action === "warning_flag.viewed",
    );

  it("is logged once for each view that shows one", async () => {
    const { id, doctorId } = await aBooking();
    await db.update(symptomSubmission).set({ redFlagRuleId: "chest_pain" });

    await doctorAppointments(doctorId);
    await doctorAppointments(doctorId);
    const events = await reads();
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      actorId: doctorId,
      metadata: { appointments: [id] },
    });
  });

  it("is not logged when the view shows none", async () => {
    const { doctorId } = await aBooking();
    await doctorAppointments(doctorId);
    await db.update(symptomSubmission).set({ redFlagRuleId: "chest_pain" });
    await doctorAppointments(doctorId, { status: "completed" });
    expect(await reads()).toEqual([]);
  });
});

describe("a visit still waiting for payment", () => {
  it("offers no history and logs no visit read", async () => {
    const { id, patientId, doctorId } = await aBooking();
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    await db
      .update(appointment)
      .set({ paymentDue: true, paidAt: null })
      .where(eq(appointment.id, id));
    expect(await canReadHistory(doctorId, patientId)).toBe(false);
    await expect(auditVisitRead(doctorId, id)).rejects.toMatchObject({
      code: "payment_required",
    });
    vi.unstubAllEnvs();
  });
});
