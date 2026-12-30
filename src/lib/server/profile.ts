import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { patientProfile, userAccount, type Gender } from "@/db/schema";
import { decryptString, encryptString } from "@/lib/crypto";
import { assertContactFree, contactValues, storedContact } from "./accounts";
import { appendAuditTx } from "./audit";
import { AppError, uniqueViolation } from "./errors";
import { verificationOn } from "./verification";

const GENDERS: readonly Gender[] = ["female", "male", "other", "undisclosed"];
const MAX_CONDITIONS = 2000;

export interface PatientProfile {
  fullName: string;
  email: string | null;
  mobile: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  knownConditions: string;
}

export async function getPatientProfile(patientId: string): Promise<PatientProfile> {
  const [row] = await db
    .select({
      fullName: userAccount.fullName,
      email: userAccount.email,
      mobile: userAccount.mobile,
      dateOfBirth: patientProfile.dateOfBirth,
      gender: patientProfile.gender,
      conditions: patientProfile.knownConditionsCipher,
    })
    .from(userAccount)
    .leftJoin(patientProfile, eq(patientProfile.userId, userAccount.id))
    .where(eq(userAccount.id, patientId));
  if (!row) throw new AppError("not_found", 404);
  const { conditions, ...profile } = row;
  return { ...profile, knownConditions: conditions ? decryptString(conditions) : "" };
}

function birthDate(value: string | undefined): string | null {
  if (!value) return null;
  const at = new Date(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(at.getTime()) ||
    !at.toISOString().startsWith(value) ||
    at.getTime() > Date.now() ||
    at.getUTCFullYear() < 1900
  ) {
    throw new AppError("invalid_date_of_birth");
  }
  return value;
}

export async function updatePatientProfile(
  patientId: string,
  input: {
    fullName: string;
    email?: string;
    mobile?: string;
    dateOfBirth?: string;
    gender?: string;
    knownConditions?: string;
  },
): Promise<void> {
  const current = await getPatientProfile(patientId);
  // Contact details left out of the request stay as they are.
  const contact = contactValues({
    fullName: input.fullName,
    email: input.email ?? current.email ?? undefined,
    mobile: input.mobile ?? current.mobile ?? undefined,
  });
  const dateOfBirth = birthDate(input.dateOfBirth);
  const gender = (input.gender || null) as Gender | null;
  if (gender && !GENDERS.includes(gender)) throw new AppError("invalid_gender");
  const conditions = input.knownConditions?.trim() ?? "";
  if (conditions.length > MAX_CONDITIONS) throw new AppError("answer_too_long");
  const details = {
    dateOfBirth,
    gender,
    knownConditionsCipher: conditions ? encryptString(conditions) : null,
  };

  // A code proved the old address or number, not the new one: ask again, in the same update.
  const contactChanged =
    contact.email !== current.email || contact.mobile !== current.mobile;
  try {
    await db.transaction(async (tx) => {
      await assertContactFree(tx, contact, patientId);
      await tx
        .update(userAccount)
        .set({
          ...storedContact("patient", contact),
          ...(contactChanged && verificationOn() ? { verifiedAt: null } : {}),
        })
        .where(eq(userAccount.id, patientId));
      await tx
        .insert(patientProfile)
        .values({ userId: patientId, ...details })
        .onConflictDoUpdate({ target: patientProfile.userId, set: details });
      await appendAuditTx(tx, {
        actorType: "patient",
        actorId: patientId,
        action: "profile.updated",
        subjectType: "user_account",
        subjectId: patientId,
      });
    });
  } catch (error) {
    if (uniqueViolation(error)) throw new AppError("duplicate_account", 409);
    throw error;
  }
}
