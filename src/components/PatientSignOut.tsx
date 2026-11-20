"use client";

import { useRouter } from "next/navigation";
import { patientCopy } from "@/i18n/patient";
import type { Locale } from "@/packages/clinical-protocol";

/** Signs the patient out of their own session cookie, then returns to login. */
export default function PatientSignOut({ locale }: { locale: Locale }) {
  const router = useRouter();
  const copy = patientCopy(locale);

  async function signOut() {
    await fetch("/api/patient/logout", {
      method: "POST",
      headers: { "content-type": "application/json" },
    });
    router.replace("/patient/login");
    router.refresh();
  }

  return (
    <button type="button" onClick={signOut} className="hf-btn">
      {copy.dashSignOut}
    </button>
  );
}
