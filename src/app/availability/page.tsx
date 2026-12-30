import ActionButton from "@/components/ActionButton";
import SlotForm from "@/components/SlotForm";
import { getOwnDoctorProfile, ownSlots } from "@/lib/server/doctors";
import { requirePage } from "@/lib/server/session";
import { clinicDayKey, formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Availability() {
  const user = await requirePage("doctor", "/availability");
  const profile = await getOwnDoctorProfile(user.id);
  const slots = profile.status === "approved" ? await ownSlots(user.id) : [];

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>Availability</h1>
      {profile.status !== "approved" ? (
        <p className="warn">You can open times once an administrator has verified you.</p>
      ) : (
        <>
          <p className="muted">All times are Pakistan time.</p>
          <br />
          <SlotForm today={clinicDayKey(new Date().toISOString())} />
          <div className="panel stack">
            <h2>Open and booked times</h2>
            {slots.length === 0 && <p className="quiet">No upcoming times yet.</p>}
            {slots.map((slot) => (
              <div key={slot.id} className="spread">
                <span>
                  {formatInClinicTime(slot.startsAt.toISOString())} ·{" "}
                  {slot.durationMinutes} min
                </span>
                {slot.booked ? (
                  <span className="tag">Booked</span>
                ) : (
                  <ActionButton
                    url={`/api/doctor/slots/${slot.id}`}
                    method="DELETE"
                    className="btn mini outline"
                  >
                    Remove
                  </ActionButton>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
