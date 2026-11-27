import { notFound } from "next/navigation";
import { patientAccountsEnabled } from "@/lib/features";

// Patient accounts are off for the pilot (ADR-0009): these pages do not exist.
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!patientAccountsEnabled()) notFound();
  return children;
}
