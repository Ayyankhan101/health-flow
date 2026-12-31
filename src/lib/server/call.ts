import { and, asc, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { callSignal, userAccount, type CallSignalKind, type Role } from "@/db/schema";
import { awaitsPayment } from "@/packages/payments";
import { holdPatient } from "./accounts";
import { callClosesAt, callOpensAt, findAppointment } from "./appointments";
import { appendAuditTx } from "./audit";
import { assertApprovedDoctor } from "./doctors";
import { AppError } from "./errors";
import { consumeRateLimit } from "./rate-limit";

const MAX_PAYLOAD = 64_000;
const KINDS: readonly CallSignalKind[] = ["join", "offer", "answer", "ice", "leave"];

type Actor = { id: string; role: Role };

export interface IceServer {
  urls: string[];
  username?: string;
  credential?: string;
}

/**
 * Without a TURN server a call only connects when both networks allow a direct
 * path, so production must set TURN_URLS.
 */
export function iceServers(
  env: Record<string, string | undefined> = process.env,
): IceServer[] {
  const list = (value?: string) =>
    (value ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  const stun = list(env.STUN_URLS);
  const turn = list(env.TURN_URLS);
  return [
    ...(stun.length > 0 ? [{ urls: stun }] : []),
    ...(turn.length > 0
      ? [{ urls: turn, username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL }]
      : []),
  ];
}

/** Checked on joining and on every signal: two parties, at the booked time. */
async function openCall(actor: Actor, appointmentId: string, now: Date) {
  const row = await findAppointment(appointmentId);
  const isDoctor = actor.role === "doctor" && row.doctorId === actor.id;
  const isPatient = actor.role === "patient" && row.patientId === actor.id;
  if (!isDoctor && !isPatient) throw new AppError("not_found", 404);
  // A call that was open can end with the visit: say how, so the screen can too.
  if (row.status === "completed") throw new AppError("visit_completed", 409);
  if (row.status === "cancelled") throw new AppError("visit_cancelled", 409);
  if (row.status !== "confirmed") throw new AppError("not_confirmed", 409);
  if (now < callOpensAt(row.startsAt)) throw new AppError("too_early", 409);
  if (now > callClosesAt(row)) throw new AppError("call_over", 409);
  await assertApprovedDoctor(db, row.doctorId);
  if (awaitsPayment(row)) throw new AppError("payment_required", 402);
  if (isDoctor && row.submissionId && !row.reviewedAt) {
    throw new AppError("report_not_reviewed", 409);
  }

  const [peer] = await db
    .select({ fullName: userAccount.fullName })
    .from(userAccount)
    .where(eq(userAccount.id, isDoctor ? row.patientId : row.doctorId));
  // The account, and the visit with it, was removed since the visit was read.
  if (!peer) throw new AppError("not_found", 404);
  return { row, peer };
}

export async function callAccess(
  actor: Actor,
  appointmentId: string,
  now: Date = new Date(),
) {
  const { row, peer } = await openCall(actor, appointmentId, now);
  return {
    appointmentId: row.id,
    startsAt: row.startsAt,
    peerName: peer.fullName,
    iceServers: iceServers(),
  };
}

export async function sendSignal(
  actor: Actor,
  appointmentId: string,
  input: { kind: string; payload?: unknown },
  now: Date = new Date(),
): Promise<{ id: number }> {
  const visit = (await openCall(actor, appointmentId, now)).row;
  const kind = input.kind as CallSignalKind;
  const payload = (input.payload ?? {}) as Record<string, unknown>;
  if (
    !KINDS.includes(kind) ||
    typeof payload !== "object" ||
    JSON.stringify(payload).length > MAX_PAYLOAD
  ) {
    throw new AppError("invalid_signal");
  }
  const limit = await consumeRateLimit(`signal:${actor.id}`, 600, 60);
  if (!limit.allowed) throw new AppError("rate_limited", 429);

  return db.transaction(async (tx) => {
    await holdPatient(tx, visit.patientId);
    const [row] = await tx
      .insert(callSignal)
      .values({ appointmentId, senderId: actor.id, kind, payload })
      .returning({ id: callSignal.id });
    if (kind === "join") {
      await appendAuditTx(tx, {
        actorType: actor.role,
        actorId: actor.id,
        action: "call.joined",
        subjectType: "appointment",
        subjectId: appointmentId,
      });
    }
    return { id: row!.id };
  });
}

/** What the other side has sent since `after`. */
export async function readSignals(
  actor: Actor,
  appointmentId: string,
  after: number,
  now: Date = new Date(),
) {
  await callAccess(actor, appointmentId, now);
  return db
    .select({ id: callSignal.id, kind: callSignal.kind, payload: callSignal.payload })
    .from(callSignal)
    .where(
      and(
        eq(callSignal.appointmentId, appointmentId),
        gt(callSignal.id, Number.isSafeInteger(after) ? after : 0),
        ne(callSignal.senderId, actor.id),
      ),
    )
    .orderBy(asc(callSignal.id))
    .limit(100);
}
