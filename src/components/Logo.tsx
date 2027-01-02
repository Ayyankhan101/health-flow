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
  loading,
}: {
  className?: string;
  alt?: string;
  /** "lazy" where it is not on the first screen: fetched when a person comes near it. */
  loading?: "lazy";
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src="/img/logo-round.webp"
      width={336}
      height={336}
      alt={alt}
      loading={loading}
    />
  );
}
