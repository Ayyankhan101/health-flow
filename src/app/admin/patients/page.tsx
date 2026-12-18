import ActionButton from "@/components/ActionButton";
import { listPatients } from "@/lib/server/admin";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminPatients() {
  await requirePage("admin");
  const patients = await listPatients();

  return (
    <div className="wrap page" dir="ltr">
      <h1>Patients</h1>
      <br />
      <div className="panel scroll">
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
                    ask={`${patient.active ? "Deactivate" : "Reactivate"} ${patient.name}?`}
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
