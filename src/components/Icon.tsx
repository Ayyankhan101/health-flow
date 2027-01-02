/** The line icons from the design prototype, on one 24×24 grid. */
const PATHS = {
  search: '<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
  pin: '<path d="M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  rise: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  fall: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
  bell: '<path d="M18.5 9a6.5 6.5 0 00-13 0C5.5 16 2 15 3 18h18c1-3-2.5-2-2.5-9ZM10 21a2.3 2.3 0 0 0 4 0"/>',
  menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  shield:
    '<path d="m12 2 8.3 3V11c0 5-3 8.5-8.3 11-5.3-2.5-8.3-6-8.3-11V5Z"/><path d="m8.6 11.6 2.3 2.4 4.8-5"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>',
  moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>',
  check: '<path d="m5 12 5 5L20 6"/>',
  video:
    '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/>',
  profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a8 6 0 0 1 16 0v1"/>',
  exit: '<path d="M10 3H4v18h6M9 12h12M16 7l5 5-5 5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h3"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',
  sound:
    '<path d="M4 9v6h4l6 5V4L8 9Z"/><path d="M17.5 8.5a5 5 0 0 1 0 7M20 5.5a9 9 0 0 1 0 13"/>',
  spark: '<path d="m10 3 2.1 7 6.9 2-6.9 2-2.1 7-2.1-7L1 12l6.9-2zM19 2v5m-2.5-2.5h5"/>',
  file: '<path d="M14 2H5v20h14V7zM14 2v5h5M8 12h8M8 16h8"/>',
  verified:
    '<path fill="currentColor" stroke="none" d="M12 0l3 2.2 3.7.2 1.1 3.5L23 8l-.8 4 .8 4-3.2 2.1-1.1 3.5-3.7.2-3 2.2-3-2.2-3.7-.2-1.1-3.5L1 16l.8-4L1 8l3.2-2.1 1.1-3.5L9 2.2z"/><path stroke="white" stroke-width="2.4" d="m7.5 12 3 3 6-6"/>',
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({
  name,
  className = "",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`ic ${name === "verified" ? "mark" : ""} ${className}`.trim()}
      // Constants from this file only; no user text ever reaches it.
      dangerouslySetInnerHTML={{ __html: PATHS[name] }}
    />
  );
}
