import { dialHref } from "@/lib/tel";

/**
 * One big tap-to-call button for the clinic's own number. Shown wherever a
 * patient may be stuck or finished, so the way out is a person, not a screen.
 * Renders nothing when the clinic has no dialable number.
 */
export default function CallClinic({ phone, label }: { phone: string | null; label: string }) {
  const href = dialHref(phone);
  if (!href) return null;

  return (
    <a href={href} className="hf-btn hf-btn-block mt-6 border border-teal-700 text-teal-900 dark:text-teal-200">
      📞 {label}
    </a>
  );
}
