/** Shown while a clinic screen loads, instead of a blank page. */
export default function ClinicLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <div className="hf-skeleton h-9 w-56" />
      <div className="hf-skeleton h-4 w-72" />
      <div className="grid gap-3 pt-2 sm:grid-cols-3">
        <div className="hf-skeleton h-28" />
        <div className="hf-skeleton h-28" />
        <div className="hf-skeleton h-28" />
      </div>
      <div className="hf-skeleton h-20" />
      <div className="hf-skeleton h-20" />
      <div className="hf-skeleton h-20" />
    </div>
  );
}
