import ActionButton from "@/components/ActionButton";
import { listDoctorApplications } from "@/lib/server/admin";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function AdminDoctors() {
  await requirePage("admin");
  const doctors = await listDoctorApplications();

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>Doctors</h1>
      <p className="muted">
        Check the documents and the registration number before approving.
      </p>
      <div className="stack">
        {doctors.length === 0 && (
          <div className="empty">No doctor has registered yet.</div>
        )}
        {doctors.map((doctor) => (
          <article key={doctor.id} className="panel stack">
            <div className="spread">
              <h2>{doctor.name}</h2>
              <span className={doctor.status === "approved" ? "tag" : "tag pending"}>
                {doctor.status}
              </span>
            </div>
            <dl className="twocol">
              <div>
                <dt>Specialty and city</dt>
                <dd>
                  {doctor.specialty}, {doctor.city}
                </dd>
              </div>
              <div>
                <dt>Registration number</dt>
                <dd>{doctor.registrationNumber}</dd>
              </div>
              <div>
                <dt>Qualifications</dt>
                <dd>
                  {doctor.qualifications} · {doctor.yearsExperience} years
                </dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{[doctor.email, doctor.mobile].filter(Boolean).join(" · ")}</dd>
              </div>
            </dl>
            <div>
              <b>Documents</b>
              {doctor.documents.length === 0 ? (
                <p className="warn">None uploaded yet.</p>
              ) : (
                <ul>
                  {doctor.documents.map((document) => (
                    <li key={document.id}>
                      <a
                        className="teal"
                        href={`/api/admin/documents/${document.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {document.filename}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="tools">
              {doctor.status !== "approved" && (
                <ActionButton
                  url={`/api/admin/doctors/${doctor.id}`}
                  body={{ decision: "approved" }}
                  ask={`Approve ${doctor.name}?`}
                >
                  Approve
                </ActionButton>
              )}
              {doctor.status === "pending" && (
                <ActionButton
                  url={`/api/admin/doctors/${doctor.id}`}
                  body={{ decision: "rejected" }}
                  ask={`Reject ${doctor.name}?`}
                  noteLabel="Reason (the doctor will see this)"
                  className="btn danger"
                >
                  Reject
                </ActionButton>
              )}
              {doctor.status === "approved" && (
                <ActionButton
                  url={`/api/admin/doctors/${doctor.id}`}
                  body={{ decision: "suspended" }}
                  ask={`Suspend ${doctor.name}?`}
                  noteLabel="Reason (the doctor will see this)"
                  className="btn danger"
                >
                  Suspend
                </ActionButton>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
