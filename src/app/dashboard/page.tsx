import Avatar from "@/components/Avatar";
import DoctorCall from "@/components/DoctorCall";
import Link from "@/components/Link";
import VisitTable from "@/components/VisitTable";
import { verificationReason } from "@/lib/server/admin";
import { doctorDashboard } from "@/lib/server/dashboard";
import { demoPhotos } from "@/lib/server/demo-photos";
import { getOwnDoctorProfile } from "@/lib/server/doctors";
import { orNotFound } from "@/lib/server/page";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Where a doctor lands: today, what is next, and what is still open. */
export default async function Dashboard() {
  const user = await requirePage("doctor", "/dashboard");
  const profile = await getOwnDoctorProfile(user.id);
  if (profile.status !== "approved") {
    return (
      <NotApproved
        status={profile.status}
        reason={await verificationReason(user.id)}
        noDocument={profile.documents.length === 0}
      />
    );
  }
  const { today, next, toReview, toClose, confirmed, freeTimes } = await orNotFound(
    doctorDashboard(user.id),
  );
  const photos = await demoPhotos(next ? [next.patientId] : []);
  const cards: [string, number, string][] = [
    ["Appointments left today", today.length, "#today"],
    ["Reports to review", toReview.length, "#review"],
    ["Confirmed appointments", confirmed, "/appointments?status=confirmed"],
    ["Free times open", freeTimes, "/availability"],
  ];

  return (
    <div className="wrap page" dir="ltr">
      <h1>Dashboard</h1>
      <div className="stats">
        {cards.map(([label, value, href]) => (
          <Link key={label} className="panel" href={href}>
            <strong>{value}</strong>
            <span className="muted">{label}</span>
          </Link>
        ))}
      </div>
      {freeTimes === 0 && (
        <p className="warn">
          Patients cannot book you: you have no free times.{" "}
          <Link href="/availability">Add times</Link>
        </p>
      )}
      <div className="stack">
        {next && (
          <section className="panel spread">
            <div className="person">
              <Avatar name={next.patientName} photo={photos[next.patientId]} />
              <div>
                <h2>Next: {next.patientName}</h2>
                <p className="muted">
                  {formatInClinicTime(next.startsAt.toISOString())} (PKT)
                </p>
              </div>
            </div>
            <div className="tools">
              <Link className="btn outline" href={`/appointments/${next.id}`}>
                Open
              </Link>
              {!next.awaitsPayment && (
                <DoctorCall
                  visit={{ ...next, status: "confirmed" }}
                  unreviewed={next.hasReport && !next.reviewed}
                />
              )}
            </div>
          </section>
        )}
        <section id="today">
          <h2>Today</h2>
          {today.length > 0 ? (
            <VisitTable rows={today} />
          ) : (
            <div className="empty">Nothing more today.</div>
          )}
        </section>
        <section id="review">
          <h2>Reports to review</h2>
          {toReview.length > 0 ? (
            <VisitTable rows={toReview} />
          ) : (
            <div className="empty">Every report has been reviewed.</div>
          )}
        </section>
        {toClose.length > 0 && (
          <section>
            <h2>Waiting to be closed</h2>
            <p className="muted">
              The time has passed. Complete the consultation, or mark it as missed.
            </p>
            <VisitTable rows={toClose} />
          </section>
        )}
      </div>
    </div>
  );
}

const WHY = {
  pending: "An administrator has to verify your documents before patients can book you.",
  rejected:
    "Your application was not approved. Correct your details or upload a new document in your profile to send it back for review.",
  suspended:
    "Your account is suspended, so patients cannot book you. Contact the administrator.",
};

function NotApproved({
  status,
  reason,
  noDocument,
}: {
  status: keyof typeof WHY;
  reason: string | null;
  /** Nothing has been uploaded, so there is nothing for an administrator to check. */
  noDocument: boolean;
}) {
  return (
    <div className="wrap page medium" dir="ltr">
      <h1>Dashboard</h1>
      <div className="panel stack">
        <span className="tag pending">Verification: {status}</span>
        <p>
          {noDocument && status !== "suspended"
            ? "Upload your registration certificate in your profile, so that we can check it."
            : WHY[status]}
        </p>
        {reason && (
          <p className="warn" dir="auto">
            Reason: {reason}
          </p>
        )}
        <Link className="btn" href="/profile">
          Open my profile
        </Link>
      </div>
    </div>
  );
}
