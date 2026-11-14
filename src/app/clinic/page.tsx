import Link from "next/link";
import { requireDoctorPage } from "@/lib/server/page-auth";
import { listAppointments } from "@/lib/server/reports";
import { Badge, Stat, formatDateTime } from "@/components/ui";

export const dynamic = "force-dynamic";

function statusMeta(status: string, redFlag: string | null) {
  if (redFlag) return { label: "Escalated", tone: "red" as const };
  switch (status) {
    case "completed":
      return { label: "Report ready", tone: "teal" as const };
    case "in_progress":
      return { label: "In progress", tone: "amber" as const };
    case "invited":
      return { label: "Link sent", tone: "neutral" as const };
    case "escalated":
      return { label: "Escalated", tone: "red" as const };
    case "abandoned":
      return { label: "Stopped early", tone: "slate" as const };
    default:
      return { label: "No interview", tone: "neutral" as const };
  }
}

export default async function ClinicDashboardPage() {
  const doctor = await requireDoctorPage();
  const rows = await listAppointments(doctor);

  const ready = rows.filter((row) => row.reportId).length;
  const escalated = rows.filter((row) => row.redFlagRuleId).length;
  const waiting = rows.filter((row) => row.status === "invited" || row.status === "in_progress").length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="hf-label">Clinic</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">Appointments</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Pre-consultation reports for {doctor.displayName}.
          </p>
        </div>
        <Link href="/clinic/appointments/new" data-tour="new-appointment" className="hf-btn hf-btn-primary">
          New appointment
        </Link>
      </div>

      <div data-tour="stats" className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Reports ready" value={ready} hint="Available to review" />
        <Stat label="Interviews open" value={waiting} hint="Invited or in progress" />
        <Stat label="Escalated" value={escalated} hint="Red flag fired" />
      </div>

      {rows.length === 0 ? (
        <div data-tour="appointments" className="hf-card mt-6 p-10 text-center">
          <p className="text-lg font-medium text-stone-900 dark:text-stone-100">No appointments yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-500 dark:text-stone-400">
            Create an appointment to generate a single-use interview link for the patient.
          </p>
          <Link href="/clinic/appointments/new" className="hf-btn hf-btn-primary mt-5">
            Create the first appointment
          </Link>
        </div>
      ) : (
        <ul data-tour="appointments" className="mt-6 space-y-2">
          {rows.map((row) => {
            const meta = statusMeta(row.status, row.redFlagRuleId);
            return (
              <li key={row.appointmentId} className="hf-card flex flex-wrap items-center gap-4 p-4 sm:p-5">
                <div className="min-w-32">
                  <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                    {formatDateTime(row.scheduledFor)}
                  </p>
                  <p className="text-xs text-stone-400">{row.templateId?.replace(/_/g, " ")}</p>
                </div>

                <div className="min-w-40 flex-1">
                  <p className="text-base font-medium text-stone-900 dark:text-stone-100">{row.patientName}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {row.quality
                      ? `${row.quality.verified}/${row.quality.total} items verified · ${row.quality.notProvided} not provided`
                      : "Report not ready"}
                  </p>
                </div>

                <Badge tone={meta.tone}>{meta.label}</Badge>

                <div className="ms-auto flex gap-2">
                  {row.reportId ? (
                    <Link
                      href={`/clinic/reports/${row.reportId}`}
                      className="hf-btn hf-btn-primary px-4 py-2 text-sm"
                    >
                      Open report
                    </Link>
                  ) : (
                    <Link
                      href={`/clinic/appointments/${row.appointmentId}`}
                      className="hf-btn hf-btn-ghost px-4 py-2 text-sm"
                    >
                      Appointment
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
