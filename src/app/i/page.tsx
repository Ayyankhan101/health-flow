import Link from "next/link";
import PatientEntryForm from "@/components/PatientEntryForm";

export const dynamic = "force-dynamic";

export default function PatientEntryPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <Link href="/" className="mb-6 text-sm font-semibold text-[#12813b]">
        ← Healthflow
      </Link>
      <div className="hf-card p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          Open your interview
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
          Your clinic sent you a single-use link. Paste the code from that link — or the
          whole link — to start or continue your interview. No account or password is
          needed for the interview itself.
        </p>
        <div className="mt-6">
          <PatientEntryForm />
        </div>
        <p className="mt-6 text-xs text-stone-600 dark:text-stone-400">Guiding Patients. Supporting Doctors.</p>
      </div>
    </div>
  );
}
