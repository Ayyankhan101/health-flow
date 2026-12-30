import QuestionsForm from "@/components/QuestionsForm";
import { getOwnDoctorProfile } from "@/lib/server/doctors";
import { doctorQuestions } from "@/lib/server/questions";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function MyQuestions() {
  const user = await requirePage("doctor", "/questions");
  const { status } = await getOwnDoctorProfile(user.id);

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>My questions</h1>
      {status !== "approved" ? (
        <p className="warn">
          You can change your questions once an administrator has verified you.
        </p>
      ) : (
        <>
          <p className="muted">
            Patients who book you get these questions. Answers already sent keep the
            questions they were asked.
          </p>
          <br />
          <QuestionsForm initial={await doctorQuestions(user.id)} />
        </>
      )}
    </div>
  );
}
