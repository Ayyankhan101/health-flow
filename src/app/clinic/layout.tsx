import ClinicHeader from "@/components/ClinicHeader";
import { getCurrentDoctor } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const doctor = await getCurrentDoctor();

  return (
    <div className="min-h-dvh">
      {doctor ? <ClinicHeader doctorName={doctor.displayName} /> : null}
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
