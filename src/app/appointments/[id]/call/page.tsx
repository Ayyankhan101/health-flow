import { notFound } from "next/navigation";
import Link from "@/components/Link";
import RefreshAt from "@/components/RefreshAt";
import VideoCall from "@/components/VideoCall";
import { errorText, translator } from "@/i18n/app";
import { callOpensAt, findAppointment } from "@/lib/server/appointments";
import { callAccess } from "@/lib/server/call";
import { AppError } from "@/lib/server/errors";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Call({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePage("patient", "doctor", `/appointments/${id}/call`);
  const locale = user.role === "doctor" ? "en" : await getLocale();
  const t = translator(locale);
  const back = user.role === "doctor" ? `/appointments/${id}` : "/appointments";

  const access = await callAccess(user, id).catch((error: unknown) => {
    if (!(error instanceof AppError)) throw error;
    if (error.status === 404) notFound();
    return error.code;
  });

  // Too early: callAccess has already shown that this person is part of the visit.
  const opensAt =
    access === "too_early" ? callOpensAt((await findAppointment(id)).startsAt) : null;

  return (
    <div className="wrap page medium">
      <h1>{t("serviceVideo")}</h1>
      {typeof access === "string" ? (
        <div className="panel stack">
          <p className="warn">{errorText(locale, access)}</p>
          {opensAt && (
            <>
              <p>
                {t("callOpensAt").replace(
                  "{time}",
                  formatInClinicTime(opensAt.toISOString(), locale),
                )}
              </p>
              <RefreshAt at={opensAt.toISOString()} />
            </>
          )}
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
