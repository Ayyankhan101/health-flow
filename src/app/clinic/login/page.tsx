import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { getCurrentDoctor } from "@/lib/server/auth";
import { Wordmark } from "@/components/ui";
import { patientAccountsEnabled } from "@/lib/features";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const doctor = await getCurrentDoctor();
  if (doctor) redirect("/clinic");

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-8">
        <Wordmark iconOnly size="lg" />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">Clinic sign in</h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Reports are visible only to the clinic that owns the appointment.
        </p>
      </div>

      <div className="hf-card p-6 sm:p-8">
        <LoginForm />
      </div>

      <p className="mt-6 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
        Pilot accounts are created by the clinic administrator.{" "}
        {patientAccountsEnabled() ? (
          <>
            Patients sign in separately with their own account at{" "}
            <Link href="/patient/login" className="font-semibold underline">
              patient sign in
            </Link>
            , or reach one interview through a single-use link.
          </>
        ) : (
          "Patients reach their interview through a single-use link."
        )}
      </p>
    </div>
  );
}
