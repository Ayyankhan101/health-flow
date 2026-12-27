import ActionButton from "@/components/ActionButton";
import AdminFilters, { oneOf } from "@/components/AdminFilters";
import { listPatients } from "@/lib/server/admin";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const ACCOUNT = ["active", "deactivated"] as const;

export default async function AdminPatients({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; account?: string | string[] }>;
}) {
  await requirePage("admin");
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q : "";
  const account = oneOf(query.account, ACCOUNT);
  const patients = await listPatients({
    q,
    active: account && account === "active",
  });

  return (
    <div className="wrap page" dir="ltr">
      <h1>Patients</h1>
      <p className="muted">
        Accounts only. Search by name, or by a complete e-mail address or mobile number.
      </p>
      <AdminFilters
        action="/admin/patients"
        search={{ label: "Name, e-mail or mobile", value: q }}
        choice={{
          name: "account",
          all: "Every account",
          options: ACCOUNT,
          value: account,
        }}
      />
      {patients.length === 0 && <div className="empty">No patient matches.</div>}
      <div className="panel scroll" hidden={patients.length === 0}>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>Joined</th>
              <th>Account</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {patients.map((patient) => (
              <tr key={patient.id}>
                <td>{patient.name}</td>
                <td>{[patient.email, patient.mobile].filter(Boolean).join(" · ")}</td>
                <td>{formatInClinicTime(patient.createdAt.toISOString())}</td>
                <td>
                  <span className={patient.active ? "tag" : "tag off"}>
                    {patient.active ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td>
                  <ActionButton
                    url={`/api/admin/patients/${patient.id}`}
                    body={{ active: !patient.active }}
                    ask={
                      patient.active
                        ? `Deactivate ${patient.name}? Their coming appointments are cancelled and the doctors are told.`
                        : `Reactivate ${patient.name}?`
                    }
                    className={patient.active ? "btn mini danger" : "btn mini alt"}
                  >
                    {patient.active ? "Deactivate" : "Reactivate"}
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
