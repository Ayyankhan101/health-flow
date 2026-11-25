import Link from "next/link";
import { notFound } from "next/navigation";
import AppointmentMeetingForm from "@/components/AppointmentMeetingForm";
import InviteLink from "@/components/InviteLink";
import { Badge, formatDateTime } from "@/components/ui";
import { requireDoctorPage } from "@/lib/server/page-auth";
import { getAppointmentDetail } from "@/lib/server/reports";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; tone: string }> = {
  no_interview: { label: "Not started", tone: "neutral" },
  invited: { label: "Link sent", tone: "neutral" },
  in_progress: { label: "In progress", tone: "amber" },
  completed: { label: "Report ready", tone: "teal" },
  escalated: { label: "Escalated", tone: "red" },
  abandoned: { label: "Stopped early", tone: "slate" },
};

export default async function AppointmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const doctor = await requireDoctorPage();
  const { id } = await params;
  const detail = await getAppointmentDetail(doctor, id);
  if (!detail) notFound();

  const status = STATUS[detail.status] ?? { label: detail.status, tone: "neutral" };
  const closed = ["completed", "escalated", "abandoned"].includes(detail.status);

  return (
    <div className="max-w-3xl">
      <Link href="/clinic" className="text-sm text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200">
        ← Appointments
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="hf-label">Appointment</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            {detail.patientName}
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {formatDateTime(detail.scheduledFor)} · {detail.doctorName} ·{" "}
            {detail.templateId?.replace(/_/g, " ") ?? "no interview yet"}
          </p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <div className="mt-6 grid gap-4">
        <section className="hf-card p-6">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Interview status</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            {detail.status === "no_interview"
              ? "The patient has booked but has not started an interview yet."
              : detail.status === "invited"
              ? "The patient has not opened the link yet."
              : detail.status === "in_progress"
                ? "The patient has consented and is answering questions. The report appears when the interview finishes."
                : detail.status === "completed"
                  ? "The interview is complete and the report is ready for review."
                  : detail.status === "escalated"
                    ? "A red flag fired during the interview. The patient was directed to urgent care and a report was created."
                    : detail.status === "abandoned"
                      ? "The patient stopped the interview. A partial report is available."
                      : "This interview is closed."}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {detail.reportId ? (
              <Link
                href={`/clinic/reports/${detail.reportId}`}
                className="hf-btn hf-btn-sm hf-btn-primary"
              >
                Open report
              </Link>
            ) : null}
          </div>
        </section>

        {!closed && detail.sessionId ? (
          <section className="hf-card p-6">
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Patient link</h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              For security, the link is shown only once when it is created. Create a new link if the
              patient did not receive the previous one — the old link stops working.
            </p>
            <div className="mt-4">
              <InviteLink appointmentId={detail.appointmentId} />
            </div>
          </section>
        ) : null}

        <section className="hf-card p-6">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Meeting link</h2>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            Healthflow does not host video: paste the clinic&apos;s room (Google Meet, Zoom, …).
          </p>
          <div className="mt-4">
            <AppointmentMeetingForm
              appointmentId={detail.appointmentId}
              initial={detail.meetingUrl}
              initialOpen={detail.meetingOpen}
              paymentStatus={detail.paymentStatus}
            />
          </div>
        </section>

        <section className="hf-card p-6">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Data handling</h2>
          <ul className="mt-2 space-y-1 text-sm text-stone-600 dark:text-stone-400">
            <li>Consent version: pilot-2026-10-23</li>
            <li>Language: {detail.locale ?? "not chosen yet"}</li>
            <li>The report is visible only to this clinic.</li>
            <li>Audio and transcripts are deleted on the clinic retention schedule.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
