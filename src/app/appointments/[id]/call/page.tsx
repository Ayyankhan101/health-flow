import Link from "next/link";
import { notFound } from "next/navigation";
import VideoCall from "@/components/VideoCall";
import { errorText, translator } from "@/i18n/app";
import { callAccess } from "@/lib/server/call";
import { AppError } from "@/lib/server/errors";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Call({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("patient", "doctor");
  const { id } = await params;
  const locale = user.role === "doctor" ? "en" : await getLocale();
  const t = translator(locale);
  const back = user.role === "doctor" ? `/appointments/${id}` : "/appointments";

  const access = await callAccess(user, id).catch((error: unknown) => {
    if (!(error instanceof AppError)) throw error;
    if (error.status === 404) notFound();
    return error.code;
  });

  return (
    <div className="wrap page medium">
      <h1>{t("serviceVideo")}</h1>
      {typeof access === "string" ? (
        <div className="panel stack">
          <p className="warn">{errorText(locale, access)}</p>
          <Link className="btn" href={back}>
            {t("navAppointments")}
          </Link>
        </div>
      ) : (
        <>
          <p className="muted">
            {formatInClinicTime(access.startsAt.toISOString(), locale)} ·{" "}
            {t("pakistanTime")}
          </p>
          <br />
          <VideoCall
            appointmentId={access.appointmentId}
            peerName={access.peerName}
            iceServers={access.iceServers}
            locale={locale}
            backHref={back}
          />
        </>
      )}
    </div>
  );
}
