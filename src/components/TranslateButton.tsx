import ActionButton from "./ActionButton";

/** Asks for the English of a report that was sent while the service did not answer. */
export default function TranslateButton({ appointmentId }: { appointmentId: string }) {
  return (
    <ActionButton
      url={`/api/appointments/${appointmentId}/translate`}
      className="btn outline"
    >
      Translate to English
    </ActionButton>
  );
}
