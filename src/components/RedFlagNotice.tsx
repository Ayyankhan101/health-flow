import { emergencyDialLinks } from "@/lib/emergency-numbers";
import type { RedFlag } from "@/lib/server/reports";
import { EMERGENCY_COPY, URGENT_COPY, type Locale } from "@/packages/clinical-protocol";

/** The fixed warning for words that name a danger sign, with numbers to call. */
export default function RedFlagNotice({
  redFlag,
  locale,
}: {
  redFlag: Pick<RedFlag, "severity"> | null;
  locale: Locale;
}) {
  if (!redFlag) return null;
  if (redFlag.severity !== "emergency") {
    return (
      <div className="warn" role="alert">
        <h2>{URGENT_COPY[locale].title}</h2>
        <p>{URGENT_COPY[locale].body}</p>
      </div>
    );
  }
  const { title, body, instruction, numbers } = EMERGENCY_COPY[locale];
  return (
    <div className="error" role="alert">
      <h2>{title}</h2>
      <p>{body}</p>
      <p>
        <b>{instruction}</b>
      </p>
      <p className="tools">
        {emergencyDialLinks(numbers).map((link) => (
          <a key={link.dial} className="btn danger" href={`tel:${link.dial}`}>
            {link.label}
          </a>
        ))}
      </p>
    </div>
  );
}
