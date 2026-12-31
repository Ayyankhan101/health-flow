import { redirect } from "next/navigation";
import ReportGate from "@/components/ReportGate";
import { getLocale } from "@/lib/server/locale";
import { orNotFound, queryText, queryUuid } from "@/lib/server/page";
import { ownSubmission } from "@/lib/server/reports";
import { requirePage } from "@/lib/server/session";
import { REPORT_DISCLAIMER } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/** One saved summary. It opens with the password, so nothing of it is read here. */
export default async function Report({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    appointment?: string | string[];
    refused?: string | string[];
  }>;
}) {
  const { id } = await params;
  const user = await requirePage("patient", `/report/${id}`);
  const { appointment, refused } = await searchParams;
  const requested = queryUuid(appointment);
  // Not saved yet: the intake page has the questions and the summary to approve.
  const { status } = await orNotFound(ownSubmission(user.id, id));
  if (status === "in_progress" || status === "ready") {
    redirect(requested ? `/intake?appointment=${requested}` : "/intake");
  }
  const locale = await getLocale();

  return (
    <div className="wrap page medium stack">
      <ReportGate
        submissionId={id}
        // Anything else in the address means that no visit is wanted.
        appointment={requested ?? (appointment === undefined ? "" : "none")}
        refused={refused ? queryText(refused) || "server_error" : ""}
        locale={locale}
      />
      <p className="quiet">{REPORT_DISCLAIMER[locale]}</p>
    </div>
  );
}
