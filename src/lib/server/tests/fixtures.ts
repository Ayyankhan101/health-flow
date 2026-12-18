import { createAdmin, registerDoctor, registerPatient } from "../accounts";
import { decideDoctor } from "../admin";
import { addDoctorDocument, addSlots } from "../doctors";

export const PASSWORD = "test-password-123";

/** A tiny but real PDF header, so the content check accepts it. */
export const PDF_BASE64 = Buffer.from("%PDF-1.4\n% test document\n").toString("base64");

let counter = 0;
const next = () => (counter += 1);

export async function aPatient(fullName = "Test Patient") {
  const n = next();
  const { userId } = await registerPatient({
    fullName,
    email: `patient${n}@example.test`,
    password: PASSWORD,
    locale: "en",
  });
  return userId;
}

export async function anAdmin() {
  const n = next();
  const { userId } = await createAdmin({
    fullName: "Test Admin",
    email: `admin${n}@example.test`,
    password: PASSWORD,
  });
  return userId;
}

export async function aPendingDoctor(
  overrides: Partial<Parameters<typeof registerDoctor>[0]> = {},
) {
  const n = next();
  const { userId } = await registerDoctor({
    fullName: `Dr Test ${n}`,
    email: `doctor${n}@example.test`,
    password: PASSWORD,
    locale: "en",
    specialty: "General Physician",
    city: "Peshawar",
    qualifications: "MBBS",
    registrationNumber: `TEST-${n}`,
    languages: "Pashto, Urdu, English",
    yearsExperience: 5,
    gender: "female",
    ...overrides,
  });
  return userId;
}

export async function anApprovedDoctor(
  overrides: Partial<Parameters<typeof registerDoctor>[0]> = {},
) {
  const doctorId = await aPendingDoctor(overrides);
  await addDoctorDocument(doctorId, {
    filename: "certificate.pdf",
    contentType: "application/pdf",
    data: PDF_BASE64,
  });
  await decideDoctor(await anAdmin(), doctorId, "approved");
  return doctorId;
}

export const hoursFromNow = (hours: number) => {
  const at = new Date(Date.now() + hours * 60 * 60 * 1000);
  at.setUTCSeconds(0, 0);
  return at;
};

/** Opens one availability slot and returns its id. */
export async function aSlot(doctorId: string, hours = 24) {
  const [slot] = await addSlots(doctorId, {
    startsAt: hoursFromNow(hours),
    durationMinutes: 30,
  });
  return slot!;
}
