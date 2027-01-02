import { recordLabel, specialtyLabel, translator, type Audience } from "@/i18n/app";
import { draftBlocks } from "@/lib/draft-blocks";
import type { English } from "@/lib/english";
import type { RecordEntry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import DraftBlocks, { EnglishNote } from "./DraftBlocks";
import TranslateButton from "./TranslateButton";

/**
 * One completed visit, as a row that opens. Closed it says when, why and with whom; open
 * it has what the doctor wrote, the prescription and the reviewed report. A doctor reads
 * it with the clinical wording (`audience="doctor"`), a patient with plain words.
 */
export default function RecordCard({
  entry,
  locale,
  audience = "patient",
  canTranslate = false,
  open = false,
  heading: Heading = "h3",
}: {
  /** With the English when a doctor reads it; a patient has their own words. */
  entry: RecordEntry & { english?: English };
  locale: Locale;
  audience?: Audience;
  /** Whether a doctor can ask for the English that is missing. */
  canTranslate?: boolean;
  /** Whether the row starts open. */
  open?: boolean;
  heading?: "h3" | "h4";
}) {
  const t = translator(locale);
  const label = (key: Parameters<typeof recordLabel>[2]) =>
    recordLabel(audience, locale, key);
  const { note, prescription, report } = entry;
  const complaint =
    report && draftBlocks(report, locale, audience, entry.english).complaint;
  const issued =
    prescription && formatInClinicTime(prescription.issuedAt.toISOString(), locale);
  const withdrawn =
    prescription?.items.length === 0 &&
    t("prescriptionWithdrawn").replace("{date}", issued!);
  const field = specialtyLabel(entry.specialty, locale);
  const [beforeName, afterName] = t("writtenBy").split("{doctor}");

  return (
    <details className="visit-row" open={open}>
      <summary>
        <span className="when">
          {formatInClinicTime(entry.startsAt.toISOString(), locale)}
        </span>
        <Heading>
          <bdi>{complaint ? complaint.text : entry.doctorName}</bdi>
        </Heading>
        {/* No names of medicines here: without the doses a closed row would read as
            "takes these now". */}
        <span className="facts">
          <span>
            {complaint && (
              <>
                <bdi>{entry.doctorName}</bdi> ·{" "}
              </>
            )}
            {field}
          </span>
          {prescription && (
            <span>
              {withdrawn ||
                t("medicineCount").replace("{count}", String(prescription.items.length))}
            </span>
          )}
        </span>
        <EnglishNote made={complaint?.english ?? null} />
        {complaint && !complaint.confirmed && (
          <span className="tag pending">{t("notSure")}</span>
        )}
      </summary>

      <div className="visit-body">
        {(note || prescription) && (
          <p className="muted">
            {beforeName}
            <bdi>{entry.doctorName}</bdi>
            {afterName}
          </p>
        )}
        <dl>
          {note?.assessment && (
            <div>
              <dt>{label("assessment")}</dt>
              <dd dir="auto">{note.assessment}</dd>
            </div>
          )}
          {note?.followUp && (
            <div>
              <dt>{label("followUp")}</dt>
              <dd dir="auto">{note.followUp}</dd>
            </div>
          )}
          {prescription && (
            <div>
              <dt>{t("prescription")}</dt>
              {withdrawn ? (
                <dd>{withdrawn}</dd>
              ) : (
                <dd>
                  <div className="scroll">
                    <table className="rx">
                      <thead>
                        <tr>
                          <th>{t("medicine")}</th>
                          <th>{t("dose")}</th>
                          <th>{label("frequency")}</th>
                          <th>{label("duration")}</th>
                          <th>{t("instructions")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prescription.items.map((item, index) => (
                          <tr key={index}>
                            {(
                              [
                                [t("medicine"), item.medicine],
                                [t("dose"), item.dose],
                                [label("frequency"), item.frequency],
                                [label("duration"), item.duration],
                                [t("instructions"), item.instructions],
                              ] as const
                            ).map(([name, value]) => (
                              <td key={name} data-label={name}>
                                {value && <span dir="auto">{value}</span>}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="small muted">
                    {t("doctor")}: <bdi>{entry.doctorName}</bdi> ·{" "}
                    {label("registrationNumber")}: <bdi>{entry.registrationNumber}</bdi>
                    <br />
                    {t("patient")}: <bdi>{entry.patientName}</bdi> · {t("date")}: {issued}
                  </p>
                </dd>
              )}
            </div>
          )}
          {note && (
            <div>
              <dt>{t("doctorNotes")}</dt>
              <dd dir="auto">{note.notes}</dd>
            </div>
          )}
        </dl>
        {report && (
          <details className="told">
            <summary>{label("reportTitle")}</summary>
            <DraftBlocks
              heading={Heading === "h3" ? "h4" : "h5"}
              content={report}
              locale={locale}
              viewer={audience}
              english={entry.english}
              translate={
                canTranslate && (
                  <span className="noprint">
                    <TranslateButton appointmentId={entry.appointmentId} />
                  </span>
                )
              }
            />
          </details>
        )}
      </div>
    </details>
  );
}
