import type { Role } from "@/db/schema";
import type { SessionUser } from "@/lib/server/accounts";
import { body, text, userRoute } from "@/lib/server/api";
import {
  attachReport,
  cancelAppointment,
  markMissed,
  rescheduleAppointment,
} from "@/lib/server/appointments";
import {
  correctNote,
  finishConsultation,
  reissuePrescription,
} from "@/lib/server/consultation";
import { AppError } from "@/lib/server/errors";
import { payForVisit } from "@/lib/server/payment";
import { reviewReport } from "@/lib/server/review";
import { translateReport } from "@/lib/server/translation";

export const dynamic = "force-dynamic";

type Run = (
  user: SessionUser,
  id: string,
  data: Record<string, unknown>,
) => Promise<void>;

const ACTIONS: Record<string, { roles: Role[]; run: Run }> = {
  cancel: {
    roles: ["patient", "doctor", "admin"],
    run: (user, id) => cancelAppointment(user, id),
  },
  reschedule: {
    roles: ["patient"],
    run: (user, id, data) => rescheduleAppointment(user.id, id, text(data.slotId)),
  },
  pay: { roles: ["patient"], run: (user, id) => payForVisit(user.id, id) },
  attach: {
    roles: ["patient"],
    run: (user, id, data) => attachReport(user.id, id, text(data.submissionId)),
  },
  missed: { roles: ["doctor"], run: (user, id) => markMissed(user.id, id) },
  review: {
    roles: ["doctor"],
    run: (user, id, data) =>
      reviewReport(
        user.id,
        id,
        (data.edits ?? {}) as Record<string, unknown>,
        (data.reasons ?? {}) as Record<string, unknown>,
        typeof data.version === "number" ? data.version : -1,
      ),
  },
  translate: { roles: ["doctor"], run: (user, id) => translateReport(user.id, id) },
  finish: {
    roles: ["doctor"],
    run: (user, id, data) => finishConsultation(user.id, id, data),
  },
  note: { roles: ["doctor"], run: (user, id, data) => correctNote(user.id, id, data) },
  prescription: {
    roles: ["doctor"],
    run: (user, id, data) => reissuePrescription(user.id, id, data.prescription),
  },
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; action: string }> },
) {
  const { id, action } = await context.params;
  const entry = Object.hasOwn(ACTIONS, action) ? ACTIONS[action]! : null;
  return userRoute(
    request,
    entry?.roles ?? ["patient", "doctor", "admin"],
    async (user) => {
      if (!entry) throw new AppError("not_found", 404);
      await entry.run(user, id, await body(request));
    },
  );
}
