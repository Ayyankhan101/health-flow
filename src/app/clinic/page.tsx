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
  const waiting = rows.filter(
    (row) => row.status === "invited" || row.status === "in_progress",
  ).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="hf-label">Clinic</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Appointments
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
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
          <Stat label="Reports ready" value={ready} hint="Available to review" />
          <Stat label="Interviews open" value={waiting} hint="Invited or in progress" />
          <Stat label="Escalated" value={escalated} hint="Red flag fired" />
        </div>

        {rows.length === 0 ? (
          <div
            data-tour="appointments"
            className="hf-card p-10 text-center lg:col-start-1 lg:row-start-1"
          >
            <p className="text-lg font-medium text-stone-900 dark:text-stone-100">
              No appointments yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-stone-500 dark:text-stone-400">
              Create an appointment to generate a single-use interview link for the
              patient.
            </p>
            <Link href="/clinic/appointments/new" className="hf-btn hf-btn-primary mt-5">
              Create the first appointment
            </Link>
          </div>
        ) : (
          <ul
            data-tour="appointments"
            className="space-y-2 lg:col-start-1 lg:row-start-1"
          >
            {rows.map((row) => {
              const meta = statusMeta(row.status, row.redFlagRuleId);
              return (
                // Mobile: date, patient, then status + action on one row. sm and up:
                // one grid row (`contents` hoists the status/action wrapper's children).
                <li
                  key={row.appointmentId}
                  className="hf-card grid gap-3 p-4 sm:grid-cols-[9rem_minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5 sm:p-5"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                      {formatDateTime(row.scheduledFor)}
                    </p>
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      {row.templateId?.replace(/_/g, " ")}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="break-words text-base font-medium text-stone-900 dark:text-stone-100">
                      {row.patientName}
                    </p>
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      {row.quality
                        ? `${row.quality.verified}/${row.quality.total} items verified · ${row.quality.notProvided} not provided`
                        : "Report not ready"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:contents">
                    <Badge tone={meta.tone}>{meta.label}</Badge>

                    <div className="flex gap-2">
                      <Link
                    href={`/clinic/appointments/${row.appointmentId}`}
                    className="hf-btn hf-btn-sm hf-btn-ghost"
                  >
                    Appointment
                  </Link>
                  {row.reportId ? (
                    <Link
                      href={`/clinic/reports/${row.reportId}`}
                      className="hf-btn hf-btn-sm hf-btn-primary"
                    >
                      Open report
                    </Link>
                  ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
