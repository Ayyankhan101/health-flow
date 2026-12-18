"use client";

export default function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="btn outline noprint" onClick={() => window.print()}>
      {label}
    </button>
  );
}
