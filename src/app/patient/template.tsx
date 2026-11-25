/**
 * A template (unlike a layout) re-mounts on every navigation, so each patient
 * screen eases in. Reduced-motion users get no animation (globals.css).
 */
export default function PatientTemplate({ children }: { children: React.ReactNode }) {
  return <div className="hf-rise">{children}</div>;
}
