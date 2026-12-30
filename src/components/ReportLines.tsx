import { translator } from "@/i18n/app";
import { lineLabel } from "@/lib/draft-blocks";
import type { ReportContent } from "@/lib/server/reports";
import type { Locale } from "@/packages/clinical-protocol";

/** A report as read-only lines; an unanswered item says so rather than vanish. */
export default function ReportLines({
  content,
  locale,
}: {
  content: ReportContent;
  locale: Locale;
}) {
  const t = translator(locale);
  return (
    <dl className="stack">
      {content.items.map((item) => (
        <div key={item.slot} className="line-item">
          <dt>{lineLabel(content, item.slot, locale)}</dt>
          <dd dir="auto">
            {item.value ?? (
              <span className="tag off">
                {item.asked === false ? "Not asked" : t("missing")}
              </span>
            )}
          </dd>
          {item.value && !item.verified && (
            <span className="tag pending">{t("notSure")}</span>
          )}
        </div>
      ))}
    </dl>
  );
}
