/** Small places: the sign alone, cut from the logo, because its words cannot be read there. */
export default function Logo() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/img/logo-sign.webp" width={156} height={122} alt="" />
      <span>
        Shifa <em>Flow</em>
      </span>
    </>
  );
}

/** The whole logo. Pass an empty `alt` where the name already stands beside it. */
export function RoundLogo({
  className = "round-logo",
  alt = "Shifa Flow",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src="/img/logo-round.webp"
      width={336}
      height={336}
      alt={alt}
    />
  );
}
