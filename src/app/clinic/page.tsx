import Link from "next/link";
import { requireDoctorPage } from "@/lib/server/page-auth";
import { listAppointments } from "@/lib/server/reports";
import { Stat, formatDateTime } from "@/components/ui";
import AppointmentList, { type AppointmentItem } from "@/components/AppointmentList";
import { filterKeyFor, groupFor } from "@/lib/appointment-list";

export const dynamic = "force-dynamic";

export default async function ClinicDashboardPage() {
  const doctor = await requireDoctorPage();
  const rows = await listAppointments(doctor);

  const now = new Date();
  const items: AppointmentItem[] = rows.map((row) => ({
    appointmentId: row.appointmentId,
    patientName: row.patientName,
    status: row.status,
    redFlagRuleId: row.redFlagRuleId,
    reportStatus: row.reportStatus,
    reportId: row.reportId,
    whenLabel: formatDateTime(row.scheduledFor),
    templateLabel: row.templateId?.replace(/_/g, " ") ?? "no interview",
    group: groupFor(row.scheduledFor, now),
    quality: row.quality,
    // Kept for ordering only; not rendered.
    scheduledFor: row.scheduledFor,
  }));

  // Today and upcoming run soonest first; earlier runs most recent first.
  items.sort((a, b) => {
    const diff = Date.parse(a.scheduledFor) - Date.parse(b.scheduledFor);
    return a.group === "earlier" && b.group === "earlier" ? -diff : diff;
  });

  const counts = { review: 0, escalated: 0, open: 0, reviewed: 0 };
  for (const item of items) counts[filterKeyFor(item)] += 1;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="hf-label">Clinic</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Appointments
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Pre-consultation reports for {doctor.displayName}.
          </p>
        </div>
        <Link
          href="/clinic/appointments/new"
          data-tour="new-appointment"
          className="hf-btn hf-btn-primary"
        >
          New appointment
        </Link>
      </div>

      {/* Mobile: stats above the list. lg and up: list left, stats in a sticky
          right rail so a long list never pushes them off screen. */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div
          data-tour="stats"
          className="grid gap-3 sm:grid-cols-3 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1 lg:grid-cols-1"
        >
          <Stat label="Reports ready" value={counts.review} hint="Waiting for your review" />
          <Stat label="Interviews open" value={counts.open} hint="Invited or in progress" />
          <Stat label="Escalated" value={counts.escalated} hint="Red flag fired" />
        </div>

        {items.length === 0 ? (
          <div
            data-tour="appointments"
            className="hf-card p-10 text-center lg:col-start-1 lg:row-start-1"
          >
            <p className="text-lg font-medium text-stone-900 dark:text-stone-100">
              No appointments yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400">
              Create an appointment to generate a single-use interview link for the patient.
            </p>
            <Link href="/clinic/appointments/new" className="hf-btn hf-btn-primary mt-5">
              Create the first appointment
            </Link>
          </div>
        ) : (
          <div className="lg:col-start-1 lg:row-start-1">
            <AppointmentList items={items} />
          </div>
        )}
      </div>
    </div>
  );
}
