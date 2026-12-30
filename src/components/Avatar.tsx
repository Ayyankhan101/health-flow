/**
 * Initials in a circle: no photographs of real people are collected. The fictional
 * people of the demo data have a made-up picture (`demoPhotos`).
 */
export default function Avatar({ name, photo }: { name: string; photo?: string | null }) {
  if (photo)
    return (
      <img className="avatar" src={photo} alt="" width={72} height={72} loading="lazy" />
    );
  const initials = name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  return (
    <span className="avatar" aria-hidden="true">
      {initials}
    </span>
  );
}
