import { emergencyDialLinks } from "@/lib/emergency-numbers";

/**
 * Emergency numbers as big tap-to-call buttons. The patient should be one tap
 * from help, not reading a number off the screen and typing it.
 */
export default function EmergencyNumbers({
  numbers,
  callLabel,
}: {
  numbers: string;
  callLabel: string;
}) {
  const links = emergencyDialLinks(numbers);
  if (links.length === 0) return null;

  return (
    <div className="mt-5 rounded-2xl bg-red-50 dark:bg-red-950 p-5">
      <p className="text-base font-medium text-red-800 dark:text-red-400">{callLabel}</p>
      <div className="mt-3 flex flex-col gap-3">
        {links.map((link) => (
          <a
            key={link.dial}
            href={`tel:${link.dial}`}
            className="flex min-h-14 items-center justify-center rounded-2xl bg-red-700 px-5 text-2xl font-semibold tracking-tight text-white hover:bg-red-800"
          >
            {link.label}
          </a>
        ))}
      </div>
    </div>
  );
}
