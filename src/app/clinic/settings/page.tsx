import ClinicPhoneForm from "@/components/ClinicPhoneForm";
import { getClinicSettings } from "@/lib/server/clinic-settings";
import { requireDoctorPage } from "@/lib/server/page-auth";

export const dynamic = "force-dynamic";

export default async function ClinicSettingsPage() {
  const doctor = await requireDoctorPage();
  const settings = await getClinicSettings(doctor);

  return (
    <div className="max-w-xl">
      <p className="hf-label">Clinic</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
        Settings
      </h1>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{settings.name}</p>
      <div className="hf-card mt-6 p-6">
        <ClinicPhoneForm initialPhone={settings.phone} canEdit={doctor.role === "admin"} />
      </div>
    </div>
  );
}
