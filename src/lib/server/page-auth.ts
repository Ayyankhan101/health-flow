import { redirect } from "next/navigation";
import { getCurrentDoctor, type CurrentDoctor } from "./auth";

export async function requireDoctorPage(): Promise<CurrentDoctor> {
  const doctor = await getCurrentDoctor();
  if (!doctor) redirect("/clinic/login");
  return doctor;
}
