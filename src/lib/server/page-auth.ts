import { redirect } from "next/navigation";
import { getCurrentDoctor, type CurrentDoctor } from "./auth";
import { getCurrentPatient, type CurrentPatient } from "./patient-auth";

export async function requireDoctorPage(): Promise<CurrentDoctor> {
  const doctor = await getCurrentDoctor();
  if (!doctor) redirect("/clinic/login");
  return doctor;
}

/** The patient dashboard and its sub-pages start at the patient login. */
export async function requirePatientPage(): Promise<CurrentPatient> {
  const patient = await getCurrentPatient();
  if (!patient) redirect("/patient/login");
  return patient;
}
