/** Shown while a patient screen loads, instead of a blank page. */
export default function PatientLoading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="mx-auto flex max-w-lg flex-col gap-4 px-6 py-10 lg:max-w-5xl"
    >
      <div className="hf-card space-y-3 p-6 sm:p-8">
        <div className="hf-skeleton h-7 w-2/3" />
        <div className="hf-skeleton h-4 w-full" />
        <div className="hf-skeleton h-4 w-5/6" />
      </div>
      <div className="hf-card space-y-3 p-6 sm:p-8">
        <div className="hf-skeleton h-5 w-1/3" />
        <div className="hf-skeleton h-12 w-full" />
        <div className="hf-skeleton h-12 w-full" />
      </div>
    </div>
  );
}
