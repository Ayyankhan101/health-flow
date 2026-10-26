"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import DoctorTour from "./DoctorTour";

const LINKS = [
  { href: "/clinic", label: "Appointments" },
  { href: "/clinic/appointments/new", label: "New appointment" },
  { href: "/clinic/metrics", label: "Pilot metrics", tourTarget: true },
];

export default function ClinicHeader({
  doctorName,
  tourCompleted,
}: {
  doctorName: string;
  tourCompleted: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  // First run opens itself; afterwards only the header button replays it.
  const [tourOpen, setTourOpen] = useState(!tourCompleted);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/clinic/login");
    router.refresh();
  }

  /** Finishing or skipping both count as seen: do not ambush them again. */
  async function closeTour() {
    setTourOpen(false);
    await fetch("/api/clinic/tour", { method: "POST" }).catch(() => undefined);
    router.refresh();
  }

  return (
    <header className="border-b border-stone-200/80 bg-white/70 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-4">
        <Link href="/clinic" className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-xl bg-teal-800 text-sm font-semibold text-white"
          >
            H
          </span>
          <span className="text-base font-semibold tracking-tight text-stone-900">Healthflow</span>
        </Link>

        <nav className="order-3 flex w-full gap-1 sm:order-2 sm:w-auto">
          {LINKS.map((link) => {
            const active =
              link.href === "/clinic"
                ? pathname === "/clinic"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                data-tour={link.tourTarget ? "nav-metrics" : undefined}
                className={[
                  "rounded-full px-3 py-2 text-sm transition",
                  active
                    ? "bg-teal-50 text-teal-900"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
                ].join(" ")}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ms-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="text-sm text-stone-500 hover:text-stone-900"
          >
            Take the tour
          </button>
          <span className="hidden text-sm text-stone-500 sm:inline">{doctorName}</span>
          <button type="button" onClick={signOut} className="text-sm text-stone-500 hover:text-stone-900">
            Sign out
          </button>
        </div>
      </div>

      <DoctorTour open={tourOpen} onDismiss={() => void closeTour()} />
    </header>
  );
}
