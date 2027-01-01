/** A booking that is not paid keeps its time for 15 minutes, and a visit that is over takes no payment. */
import { desc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent, payment } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { FakePaymentProvider } from "@/packages/payments";
import {
  bookAppointment,
  cancelAppointment,
  patientAppointments,
  rescheduleAppointment,
} from "../appointments";
import { doctorDashboard } from "../dashboard";
import { freeSlots, getDoctor, ownSlots, removeSlot } from "../doctors";
import { listNotifications } from "../notifications";
import { confirmPayment, payForVisit, startPayment } from "../payment";
import { removePatientAccount } from "../removal";
import { patientVisit } from "../visit";
import {
  PASSWORD,
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
  overlapping,
  stoppedAt,
} from "./fixtures";

const provider = new FakePaymentProvider();
const MINUTE = 60_000;
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * MINUTE);
const minutesAfter = (at: Date, minutes: number) =>
  new Date(at.getTime() + minutes * MINUTE);

beforeEach(async () => {
  await resetDatabase();
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Booked just now and not paid. */
async function anUnpaidVisit(hours = 24) {
  const patientId = await aPatient("Amina Khan");
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId, hours);
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  return { patientId, doctorId, slot, id };
}

const visitOf = async (id: string) => {
  const [row] = await db.select().from(appointment).where(eq(appointment.id, id));
  return row!;
};
const kinds = async (userId: string) =>
  (await listNotifications(userId)).map((notice) => notice.kind);
const freeIds = async (doctorId: string, now?: Date, viewerId?: string) =>
  (await freeSlots(doctorId, now, viewerId)).map((slot) => slot.id);

describe("the time of a booking that is not paid", () => {
  it("is kept for 15 minutes", async () => {
    const { doctorId, slot, id } = await anUnpaidVisit();
    const other = await aPatient();
    expect(await freeIds(doctorId, inMinutes(14))).toEqual([]);
    expect((await getDoctor(doctorId, inMinutes(14)))!.nextSlot).toBeNull();
    await expect(
      bookAppointment(other, { slotId: slot.id }, inMinutes(14)),
    ).rejects.toMatchObject({ code: "slot_taken", status: 409 });
    expect((await visitOf(id)).status).toBe("confirmed");
  });

  it("is offered to everybody after that", async () => {
    const { doctorId, slot, id } = await anUnpaidVisit();
    expect(await freeIds(doctorId, inMinutes(16))).toEqual([slot.id]);
    expect((await getDoctor(doctorId, inMinutes(16)))!.nextSlot).toEqual(slot.startsAt);
    // Nobody has taken it, so nothing has happened to the visit.
    expect((await visitOf(id)).status).toBe("confirmed");
  });

  it("goes to the next patient who books it, and both sides are told", async () => {
    const { patientId, doctorId, slot, id } = await anUnpaidVisit();
    const other = await aPatient();
    const taken = await bookAppointment(other, { slotId: slot.id }, inMinutes(16));

    expect((await visitOf(id)).status).toBe("cancelled");
    expect(await visitOf(taken.id)).toMatchObject({
      status: "confirmed",
      patientId: other,
    });
    expect(await kinds(patientId)).toEqual(["appointment_lapsed"]);
    expect(await kinds(doctorId)).toEqual(
      expect.arrayContaining(["appointment_cancelled", "appointment_booked"]),
    );
    expect(await kinds(other)).toEqual([]);

    const [event] = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "appointment.lapsed"));
    expect(event).toMatchObject({ actorType: "system", actorId: null, subjectId: id });
    // The one who lost it learns nothing about who took it.
    expect(JSON.stringify(event)).not.toContain(other);
    await expect(startPayment(patientId, id, provider)).rejects.toMatchObject({
      code: "not_confirmed",
    });
  });

  it("also goes to a patient who moves their visit there", async () => {
    const { patientId, doctorId, slot, id } = await anUnpaidVisit();
    const other = await aPatient();
    const own = await aSlot(doctorId, 48);
    const visit = await bookAppointment(other, { slotId: own.id });
    await payForVisit(other, visit.id, provider);

    await expect(
      rescheduleAppointment(other, visit.id, slot.id, inMinutes(14)),
    ).rejects.toMatchObject({ code: "slot_taken" });
    await rescheduleAppointment(other, visit.id, slot.id, inMinutes(16));

    expect((await visitOf(id)).status).toBe("cancelled");
    expect((await visitOf(visit.id)).startsAt).toEqual(slot.startsAt);
    expect(await kinds(patientId)).toEqual(["appointment_lapsed"]);
  });

  it("can still be paid until somebody takes it, and is then theirs for good", async () => {
    const { patientId, doctorId, slot, id } = await anUnpaidVisit();
    await payForVisit(patientId, id, provider, inMinutes(60));
    expect(await freeIds(doctorId, inMinutes(61))).toEqual([]);
    await expect(
      bookAppointment(await aPatient(), { slotId: slot.id }, inMinutes(61)),
    ).rejects.toMatchObject({ code: "slot_taken" });
    expect((await visitOf(id)).status).toBe("confirmed");
  });

  it("is not offered to the patient whose visit is in it", async () => {
    const { patientId, doctorId, slot } = await anUnpaidVisit();
    const other = await aPatient();
    expect(await freeIds(doctorId, inMinutes(16), patientId)).toEqual([]);
    expect(await freeIds(doctorId, inMinutes(16), other)).toEqual([slot.id]);
  });

  it("is not kept longer because the patient moved the visit", async () => {
    const { patientId, doctorId, id } = await anUnpaidVisit();
    const later = await aSlot(doctorId, 48);
    await rescheduleAppointment(patientId, id, later.id, inMinutes(10));
    expect(await freeIds(doctorId, inMinutes(14))).not.toContain(later.id);
    expect(await freeIds(doctorId, inMinutes(16))).toContain(later.id);
  });

  it("is not taken from the patient by their own second booking", async () => {
    const { patientId, slot, id } = await anUnpaidVisit();
    await expect(
      bookAppointment(patientId, { slotId: slot.id }, inMinutes(16)),
    ).rejects.toMatchObject({ code: "patient_busy" });
    expect((await visitOf(id)).status).toBe("confirmed");
    expect(await kinds(patientId)).toEqual([]);
  });

  it("stays with the patient when the other booking is refused", async () => {
    const { patientId, doctorId, slot, id } = await anUnpaidVisit();
    const other = await aPatient();
    const elsewhere = await anApprovedDoctor();
    const busy = await aSlot(elsewhere, 24);
    await bookAppointment(other, { slotId: busy.id });
    await expect(
      bookAppointment(other, { slotId: slot.id }, inMinutes(16)),
    ).rejects.toMatchObject({ code: "patient_busy" });
    expect((await visitOf(id)).status).toBe("confirmed");
    expect(await kinds(patientId)).toEqual([]);
    expect(await kinds(doctorId)).not.toContain("appointment_cancelled");
  });

  it("leaves the answers usable for another booking", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const submissionId = await aSubmittedReport(patientId);
    await bookAppointment(patientId, { slotId: slot.id, submissionId });
    await bookAppointment(await aPatient(), { slotId: slot.id }, inMinutes(16));

    const next = await aSlot(doctorId, 48);
    const { id } = await bookAppointment(patientId, { slotId: next.id, submissionId });
    expect((await visitOf(id)).submissionId).toBe(submissionId);
  });

  it("is still booked on the doctor's own pages until somebody else has it", async () => {
    const { doctorId, slot } = await anUnpaidVisit();
    const now = inMinutes(16);
    expect(await ownSlots(doctorId, now)).toMatchObject([{ id: slot.id, booked: true }]);
    expect((await doctorDashboard(doctorId, now)).freeTimes).toBe(0);
    vi.useFakeTimers({ toFake: ["Date"], now });
    try {
      await expect(removeSlot(doctorId, slot.id)).rejects.toMatchObject({
        code: "slot_booked",
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("a booking that owes nothing", () => {
  it("keeps its time when it was made while payment was off", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "off");
    const { doctorId, slot, id } = await anUnpaidVisit();
    const other = await aPatient();
    for (const setting of ["off", "fake"]) {
      vi.stubEnv("PAYMENT_PROVIDER", setting);
      expect(await freeIds(doctorId, inMinutes(16)), setting).toEqual([]);
      await expect(
        bookAppointment(other, { slotId: slot.id }, inMinutes(16)),
        setting,
      ).rejects.toMatchObject({ code: "slot_taken" });
    }
    expect((await visitOf(id)).status).toBe("confirmed");
  });

  it("keeps its time once payment is turned off", async () => {
    const { doctorId, slot, id } = await anUnpaidVisit();
    vi.stubEnv("PAYMENT_PROVIDER", "off");
    expect(await freeIds(doctorId, inMinutes(16))).toEqual([]);
    await expect(
      bookAppointment(await aPatient(), { slotId: slot.id }, inMinutes(16)),
    ).rejects.toMatchObject({ code: "slot_taken" });
    expect((await visitOf(id)).status).toBe("confirmed");
  });
});

describe("a time that is taken over while something else happens to it", () => {
  /** An unpaid visit with its checkout open, and somebody who books the time 16 minutes later. */
  async function aContest() {
    const visit = await anUnpaidVisit();
    const { reference } = await startPayment(visit.patientId, visit.id, provider);
    const other = await aPatient();
    return {
      ...visit,
      other,
      reference,
      pay: () => confirmPayment(visit.patientId, reference, provider),
      take: () => bookAppointment(other, { slotId: visit.slot.id }, inMinutes(16)),
    };
  }

  it("belongs to the one who paid first", async () => {
    const { pay, take, id, patientId, doctorId } = await aContest();
    const [paid, taken] = await overlapping(pay, take);
    expect(paid!.status).toBe("fulfilled");
    expect(taken).toMatchObject({ status: "rejected", reason: { code: "slot_taken" } });
    expect(await visitOf(id)).toMatchObject({ status: "confirmed" });
    expect((await visitOf(id)).paidAt).not.toBeNull();
    expect(await kinds(patientId)).toEqual([]);
    expect(await kinds(doctorId)).toContain("appointment_paid");
  });

  it("belongs to the one who booked it first, and the payment says so", async () => {
    const { pay, take, id, doctorId } = await aContest();
    const [taken, paid] = await overlapping(take, pay);
    expect(taken!.status).toBe("fulfilled");
    expect(paid).toMatchObject({ status: "rejected", reason: { code: "not_confirmed" } });
    expect(await visitOf(id)).toMatchObject({ status: "cancelled", paidAt: null });
    expect(await kinds(doctorId)).not.toContain("appointment_paid");
    // What the provider said is kept, so the money can be found and given back.
    const [kept] = await db.select().from(payment);
    expect(kept).toMatchObject({ appointmentId: id, status: "succeeded" });
    // Asked again, it does not turn into a paid visit.
    await expect(pay()).rejects.toMatchObject({ code: "not_confirmed" });
  });

  it("goes to one of two patients who book it together", async () => {
    const { slot, id, patientId } = await aContest();
    const both = [await aPatient(), await aPatient()];
    const [first, second] = both.map(
      (who) => () => bookAppointment(who, { slotId: slot.id }, inMinutes(16)),
    );
    const results = await overlapping(first!, second!);
    expect(results).toMatchObject([
      { status: "fulfilled" },
      { status: "rejected", reason: { code: "slot_taken" } },
    ]);
    expect((await visitOf(id)).status).toBe("cancelled");
    expect(await kinds(patientId)).toEqual(["appointment_lapsed"]);
  });

  it("does not cancel a visit that its patient has just moved away", async () => {
    const { take, patientId, doctorId, id } = await aContest();
    const later = await aSlot(doctorId, 48);
    const results = await overlapping(
      () => rescheduleAppointment(patientId, id, later.id, inMinutes(16)),
      take,
    );
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "fulfilled"]);
    expect(await visitOf(id)).toMatchObject({
      status: "confirmed",
      startsAt: later.startsAt,
    });
    expect(await kinds(patientId)).toEqual([]);
  });

  it("never deadlocks two patients who move into each other's time", async () => {
    const doctorId = await anApprovedDoctor();
    const [a, b] = [await aPatient(), await aPatient()];
    const [slotA, slotB] = [await aSlot(doctorId, 24), await aSlot(doctorId, 48)];
    const visitA = await bookAppointment(a, { slotId: slotA.id });
    const visitB = await bookAppointment(b, { slotId: slotB.id });
    // Both stop where they have taken a time and not yet moved their own visit into it.
    const results = await stoppedAt(
      "select pg_advisory_xact_lock(hashtext(id)) from unnest(string_to_array($1, ',')) id",
      `${a},${b}`,
      [
        () => rescheduleAppointment(a, visitA.id, slotB.id, inMinutes(16)),
        () => rescheduleAppointment(b, visitB.id, slotA.id, inMinutes(16)),
      ],
    );
    // Whoever is first has the time; the other one's visit was in it and is gone.
    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(results).toContainEqual(
      expect.objectContaining({
        reason: expect.objectContaining({ code: "not_confirmed" }),
      }),
    );
    const statuses = [await visitOf(visitA.id), await visitOf(visitB.id)];
    expect(statuses.map((row) => row.status).sort()).toEqual(["cancelled", "confirmed"]);
  });

  it("works while the patient who had it removes their account", async () => {
    const { take, patientId, id, other } = await aContest();
    const [removed, taken] = await overlapping(
      () => removePatientAccount(patientId, PASSWORD),
      take,
    );
    expect(removed!.status).toBe("fulfilled");
    expect(taken!.status).toBe("fulfilled");
    expect(await visitOf(id)).toBeUndefined();
    expect(await patientAppointments(other)).toMatchObject([{ status: "confirmed" }]);
  });

  it("stays taken when the doctor cancels the unpaid visit just after", async () => {
    const { take, doctorId, slot, id } = await aContest();
    const [taken, cancelled] = await overlapping(take, () =>
      cancelAppointment({ id: doctorId, role: "doctor" }, id),
    );
    expect(taken!.status).toBe("fulfilled");
    expect(cancelled).toMatchObject({
      status: "rejected",
      reason: { code: "not_confirmed" },
    });
    expect(await ownSlots(doctorId)).toMatchObject([{ id: slot.id, booked: true }]);
  });

  it("goes to nobody when the doctor cancels the unpaid visit just before", async () => {
    const { take, doctorId, other, id, patientId } = await aContest();
    const [cancelled, taken] = await overlapping(
      () => cancelAppointment({ id: doctorId, role: "doctor" }, id),
      take,
    );
    expect(cancelled!.status).toBe("fulfilled");
    expect(taken).toMatchObject({
      status: "rejected",
      reason: { code: "slot_not_found" },
    });
    expect(await ownSlots(doctorId)).toEqual([]);
    expect(await patientAppointments(other)).toEqual([]);
    expect(await kinds(patientId)).toEqual(["appointment_cancelled"]);
  });

  it("gets no visit moved into it when the doctor cancels just before", async () => {
    const { doctorId, slot, other, id } = await aContest();
    const own = await aSlot(doctorId, 48);
    const visit = await bookAppointment(other, { slotId: own.id });
    const [cancelled, moved] = await overlapping(
      () => cancelAppointment({ id: doctorId, role: "doctor" }, id),
      () => rescheduleAppointment(other, visit.id, slot.id, inMinutes(16)),
    );
    expect(cancelled!.status).toBe("fulfilled");
    expect(moved).toMatchObject({
      status: "rejected",
      reason: { code: "slot_not_found" },
    });
    expect((await visitOf(visit.id)).startsAt).toEqual(own.startsAt);
  });
});

describe("a visit whose time is over", () => {
  it("takes no payment, not even on a page that was left open", async () => {
    const { patientId, slot, id } = await anUnpaidVisit();
    await startPayment(patientId, id, provider);
    const end = minutesAfter(slot.startsAt, slot.durationMinutes);
    for (const late of [end, minutesAfter(end, 24 * 60)]) {
      await expect(
        payForVisit(patientId, id, provider, late),
        late.toISOString(),
      ).rejects.toMatchObject({ code: "call_over", status: 409 });
    }
    expect((await visitOf(id)).paidAt).toBeNull();
    const [last] = await db.select().from(auditEvent).orderBy(desc(auditEvent.seq));
    expect(last!.action).toBe("payment.started");
  });

  it("can be paid until then, also once it has begun", async () => {
    const { patientId, slot, id } = await anUnpaidVisit();
    await payForVisit(
      patientId,
      id,
      provider,
      minutesAfter(slot.startsAt, slot.durationMinutes - 1),
    );
    expect((await visitOf(id)).paidAt).not.toBeNull();
  });

  it("is listed as paid from then on, and not before", async () => {
    const { patientId, id } = await anUnpaidVisit();
    expect(await patientAppointments(patientId)).toMatchObject([{ paid: false }]);
    await payForVisit(patientId, id, provider);
    expect(await patientAppointments(patientId)).toMatchObject([{ paid: true }]);
  });
});

describe("what the patient's pages say about the payment", () => {
  const both = async (patientId: string, id: string, now: Date) => {
    const [listed] = await patientAppointments(patientId, now);
    const { canPay, payBy, lapsed, canJoin } = await patientVisit(patientId, id, now);
    expect(listed).toMatchObject({ canPay, payBy, lapsed, canJoin });
    return { canPay, payBy, lapsed, canJoin };
  };

  it("is until when the time is kept, then that it is not, then that it is over", async () => {
    const { patientId, slot, id } = await anUnpaidVisit();
    const { createdAt } = await visitOf(id);
    const end = minutesAfter(slot.startsAt, slot.durationMinutes);
    expect(await both(patientId, id, inMinutes(1))).toMatchObject({
      canPay: true,
      payBy: minutesAfter(createdAt, 15),
      lapsed: false,
    });
    expect(await both(patientId, id, inMinutes(16))).toMatchObject({
      canPay: true,
      payBy: null,
      lapsed: true,
    });
    // Once it has begun nobody can book it, so there is nothing to warn about.
    expect(await both(patientId, id, minutesAfter(slot.startsAt, 1))).toMatchObject({
      canPay: true,
      payBy: null,
      lapsed: false,
    });
    // Unpaid it never opened, so the half hour that calls may run over is no use either.
    expect(await both(patientId, id, end)).toEqual({
      canPay: false,
      payBy: null,
      lapsed: false,
      canJoin: false,
    });
  });

  it("is nothing once it is paid, cancelled or without a fee", async () => {
    const nothing = { canPay: false, payBy: null, lapsed: false };
    const { patientId, id, doctorId } = await anUnpaidVisit();
    await payForVisit(patientId, id, provider);
    expect(await both(patientId, id, inMinutes(16))).toMatchObject(nothing);

    const gone = await aPatient();
    const slot = await aSlot(doctorId, 48);
    const visit = await bookAppointment(gone, { slotId: slot.id });
    await cancelAppointment({ id: gone, role: "patient" }, visit.id);
    expect(await both(gone, visit.id, inMinutes(16))).toMatchObject(nothing);

    vi.stubEnv("PAYMENT_PROVIDER", "off");
    const free = await aPatient();
    const other = await aSlot(doctorId, 72);
    const owesNothing = await bookAppointment(free, { slotId: other.id });
    expect(await both(free, owesNothing.id, inMinutes(16))).toMatchObject(nothing);
  });
});
