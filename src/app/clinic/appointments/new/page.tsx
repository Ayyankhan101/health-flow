import Link from "next/link";
import NewAppointmentForm from "@/components/NewAppointmentForm";
import { requireDoctorPage } from "@/lib/server/page-auth";
import { allTemplates } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function NewAppointmentPage() {
  await requireDoctorPage();
  const templates = allTemplates().map((template) => ({
    id: template.id,
    name: template.name.en,
  }));

  return (
    <div className="max-w-3xl">
      <Link href="/clinic" className="text-sm text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200">
        ← Appointments
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
        New appointment
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-500 dark:text-stone-400">
        Creating an appointment generates a single-use interview link. The patient completes the
        interview before the consultation; the report appears on your dashboard.
      </p>

      <div className="mt-6">
        <NewAppointmentForm templates={templates} />
      </div>
    </div>
  );
}
