import ClinicHeader from "@/components/ClinicHeader";
import { getCurrentDoctor } from "@/lib/server/auth";
import { hasCompletedTour } from "@/lib/server/tour";

export const dynamic = "force-dynamic";

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const doctor = await getCurrentDoctor();
  const tourCompleted = doctor ? await hasCompletedTour(doctor.id) : true;

  return (
    <div className="min-h-dvh">
      {doctor ? (
        <ClinicHeader doctorName={doctor.displayName} tourCompleted={tourCompleted} />
      ) : null}
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
