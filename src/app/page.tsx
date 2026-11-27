import Link from "next/link";
import { Wordmark } from "@/components/ui";
import { patientAccountsEnabled } from "@/lib/features";

// The patient-account links depend on a runtime flag (ADR-0009).
export const dynamic = "force-dynamic";

/* ------------------------------------------------------------------ icons */

type IconProps = { className?: string };

function IconGlobe({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" />
    </svg>
  );
}

function IconLink({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <path d="M10 13a4 4 0 0 0 5.7.4l3-3A4 4 0 0 0 13 4.7l-1.4 1.4" />
      <path d="M14 11a4 4 0 0 0-5.7-.4l-3 3A4 4 0 0 0 11 19.3l1.4-1.4" />
    </svg>
  );
}

function IconDoc({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </svg>
  );
}

function IconAlert({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <path d="M12 4.5 2.8 20h18.4z" />
      <path d="M12 10v4.2M12 17.2v.2" />
    </svg>
  );
}

function IconShield({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <path d="M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </svg>
  );
}

function IconChat({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
    >
      <path d="M4 5h16v11H9l-5 4z" />
      <path d="M8 9h8M8 12.5h5" />
    </svg>
  );
}

function IconCheck({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
    >
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>
  );
}

function IconArrow({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
    >
      <path d="M5 12h13M13 6.5 18.5 12 13 17.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ content */

const TILES = [
  {
    title: "Four languages,\none interview",
    body: "Urdu, Roman Urdu, English and Pashto — the patient picks before the first question.",
    tone: "accent" as const,
    icon: IconGlobe,
  },
  {
    title: "A single-use\ninvitation",
    body: "One link, one interview, expires in 72 hours. There is no patient account.",
    tone: "dark" as const,
    icon: IconLink,
  },
  {
    title: "A report in the\ndoctor's hands",
    body: "Structured sections, quality chips, and a quote from the transcript behind every line.",
    tone: "accent" as const,
    icon: IconDoc,
  },
  {
    title: "Red flags stop\nthe interview",
    body: "Ten rules end the interview, show emergency numbers and escalate to the clinic.",
    tone: "dark" as const,
    icon: IconAlert,
  },
];

const FEATURES = [
  {
    title: "Consent comes first",
    body: "No utterance is recorded until the patient agrees to the interview and to sharing the report with their clinic.",
    icon: IconShield,
  },
  {
    title: "The interview, in their language",
    body: "Questions come from a clinician-reviewed bank in four languages. The patient can skip any question or stop at any time.",
    icon: IconChat,
  },
  {
    title: "A structured, source-linked report",
    body: "Answers arrive as report items with verified, unverified and not-provided states — never as a diagnosis.",
    icon: IconDoc,
  },
  {
    title: "Corrections on the record",
    body: "When the doctor corrects a line, the previous value, the reason and the author are kept as a revision.",
    icon: IconLink,
  },
];

const FLOW_LEFT = [
  {
    title: "Invitation issued",
    body: "The clinic creates an appointment and sends one single-use link to the patient.",
  },
  {
    title: "Consent recorded",
    body: "The agreement, the chosen language and the session are written to the audit chain first.",
  },
  {
    title: "The interview runs",
    body: "One question at a time, spoken or typed, with progress the patient can see.",
  },
];

const FLOW_RIGHT = [
  {
    title: "Skip or stop anytime",
    body: "Skipped questions are recorded as not provided — the interview never fills them in.",
  },
  {
    title: "Report assembled",
    body: "Sections, quality chips and a source quote behind every verified line.",
  },
  {
    title: "The doctor reviews",
    body: "Mark the report reviewed, or correct a line with a reason that stays on file.",
  },
];

const TEMPLATES = [
  {
    name: "General consultation",
    questions: "13 questions",
    detail: "Complaint, onset, duration, pain, medicines, allergies and past conditions.",
    accent: true,
  },
  {
    name: "Mental health",
    questions: "12 questions",
    detail: "Sleep, mood, anxiety, appetite, previous treatment and safety questions.",
    accent: false,
  },
  {
    name: "Follow-up",
    questions: "6 questions",
    detail:
      "Change since the last visit, adherence, side effects and questions for the doctor.",
    accent: false,
  },
  {
    name: "Emergency escalation",
    questions: "10 red-flag rules",
    detail:
      "Chest pain, breathing, bleeding, stroke signs and more stop the interview at once.",
    accent: true,
  },
];

const STEPS = [
  {
    title: "Create the appointment",
    body: "One click generates the single-use interview link for the patient.",
  },
  {
    title: "The patient answers",
    body: "At home, in their own language, speaking or typing — before the visit.",
  },
  {
    title: "The doctor decides",
    body: "The report is waiting in the dashboard. Every clinical call stays with the doctor.",
  },
];

const FACTS = [
  { value: "4", label: "Supported languages" },
  { value: "3", label: "Reviewed question banks" },
  { value: "10", label: "Emergency rules" },
  { value: "0", label: "Diagnoses, ever" },
];

const QUALITY_ROWS = [
  "Verified items carry a quote from the transcript",
  "Unverified items are shown separately, never as fact",
  "Unanswered questions are listed as not provided",
  "Every correction records who, why and when",
];

const GUARDRAILS = [
  { title: "No diagnosis", body: "It never names, suggests or rules out a condition." },
  { title: "No medicines", body: "It never names, suggests or prescribes a drug." },
  { title: "No treatment", body: "It never recommends a course of care." },
  { title: "No clinical judgement", body: "It never replaces the doctor's assessment." },
];

const FAQ = [
  {
    q: "Does Healthflow diagnose or prescribe?",
    a: "No. It collects the patient's reported history and organises it for the doctor. It never names a condition, never names a medicine and never recommends a treatment — those decisions stay with the clinician.",
  },
  {
    q: "Who can read a patient's report?",
    a: "Only doctors inside the clinic that created the appointment. Reports never leave that clinic, other clinics cannot see them, and every access and correction is written to an audit trail.",
  },
  {
    q: "What happens if the answers suggest an emergency?",
    a: "One of ten red-flag rules stops the interview immediately, shows the patient emergency numbers (Rescue 1122 · Edhi 115), and marks the report as escalated so the doctor sees it first.",
  },
  {
    q: "How is the patient's data kept?",
    a: "Phone numbers are encrypted at rest. Recordings are deleted after 7 days and transcripts after 30 days by default, on the clinic's retention schedule — the consent screen tells the patient the exact schedule before they start.",
  },
  {
    q: "What does the patient need to open the interview?",
    a: "A single-use link that expires in 72 hours. There is no patient account, no password and no app to install.",
  },
];

/* -------------------------------------------------------------------- page */

function SectionHeading({
  eyebrow,
  lead,
  accent,
  trailing,
  sub,
}: {
  eyebrow?: string;
  lead: string;
  accent?: string;
  trailing?: string;
  sub?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {eyebrow ? (
        <p className="flex items-center justify-center gap-2 text-sm font-semibold text-[#12813b] dark:text-[#46ffa6]">
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-[#0a5c2a] dark:bg-[#46ffa6]"
          />
          {eyebrow}
        </p>
      ) : null}
      <h2 className="mt-4 text-4xl leading-[1.08] font-extrabold tracking-tight text-[#07310b] dark:text-[#e6efe9] sm:text-5xl">
        {lead}{" "}
        {accent ? (
          <span className="text-[#12813b] dark:text-[#46ffa6]">{accent}</span>
        ) : null}
        {trailing ? <span> {trailing}</span> : null}
      </h2>
      {sub ? (
        <p className="mt-5 text-lg leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
          {sub}
        </p>
      ) : null}
    </div>
  );
}

const NAV_LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#report", label: "What the doctor gets" },
  { href: "#guardrails", label: "Boundaries" },
  { href: "#faq", label: "Questions" },
];

function headerCtas() {
  return [
    { href: "/i", label: "Open my interview", className: "lp-btn-glass" },
    ...(patientAccountsEnabled()
      ? [{ href: "/patient/login", label: "Patient sign in", className: "lp-btn-glass" }]
      : []),
    { href: "/clinic/login", label: "Clinic sign in", className: "lp-btn-accent" },
  ];
}

export default function HomePage() {
  const HEADER_CTAS = headerCtas();
  return (
    <div className="lp min-h-dvh">
      {/* ------------------------------------------------------ hero + nav */}
      <div className="lp-hero relative overflow-hidden">
        <div
          aria-hidden
          className="lp-stripes pointer-events-none absolute -top-24 -right-32 hidden h-[28rem] w-[28rem] rotate-12 rounded-full opacity-40 lg:block"
        />

        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <Link href="/" aria-label="Healthflow home">
            <Wordmark tone="landing" />
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-[#b7cfc6] lg:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="transition hover:text-[#0cff81]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            {HEADER_CTAS.map((cta) => (
              <Link
                key={cta.href}
                href={cta.href}
                className={`hf-btn ${cta.className} px-5 py-2.5 text-sm font-semibold`}
              >
                {cta.label}
              </Link>
            ))}
          </div>

          {/* Below lg the nav and sign-in buttons collapse into one disclosure.
              Native <details>: no client JS, keyboard and screen-reader friendly. */}
          <details className="lg:hidden">
            <summary className="hf-btn lp-btn-glass cursor-pointer list-none px-5 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              Menu
            </summary>
            <div className="absolute inset-x-6 top-full z-20 -mt-2 rounded-3xl border border-white/15 bg-[#00323a] p-4 shadow-2xl">
              <nav className="grid text-sm font-medium text-[#b7cfc6]">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="rounded-xl px-3 py-3 transition hover:bg-white/10 hover:text-[#0cff81]"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="mt-3 grid gap-2 border-t border-white/10 pt-4">
                {HEADER_CTAS.map((cta) => (
                  <Link
                    key={cta.href}
                    href={cta.href}
                    className={`hf-btn hf-btn-block ${cta.className} py-3 text-sm font-semibold`}
                  >
                    {cta.label}
                  </Link>
                ))}
              </div>
            </div>
          </details>
        </header>

        <section className="relative mx-auto max-w-5xl px-6 pt-14 pb-16 text-center sm:pt-20">
          <h1 className="text-5xl leading-[1.02] font-extrabold tracking-tight text-white sm:text-7xl">
            Better information.
            <br />
            Better <span className="text-[#0cff81]">consultations.</span>
          </h1>
          <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-[#b7cfc6]">
            Healthflow collects a patient&apos;s reported medical history before the
            appointment and hands the doctor a structured, source-linked report — so the
            consultation starts with the patient, not with paperwork.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link href="/i" className="hf-btn lp-btn-accent px-7 font-semibold">
              I have an invitation
            </Link>
            {patientAccountsEnabled() ? (
              <Link href="/patient/signup" className="hf-btn lp-btn-glass px-7">
                Create a patient account
              </Link>
            ) : null}
            <Link href="/clinic/login" className="hf-btn lp-btn-glass px-7">
              Open the clinic dashboard
            </Link>
            <a href="#how" className="hf-btn lp-btn-glass px-7">
              How it works
            </a>
          </div>
        </section>

        {/* tile row — sits on the dark hero, ending where the white begins */}
        <div className="relative mx-auto grid max-w-6xl gap-4 px-6 pb-14 sm:grid-cols-2 lg:grid-cols-4">
          {TILES.map((tile) => {
            const Icon = tile.icon;
            const accent = tile.tone === "accent";
            return (
              <article
                key={tile.title}
                className={[
                  "relative flex min-h-64 flex-col justify-between overflow-hidden rounded-3xl p-6",
                  accent
                    ? "lp-stripes-on-accent bg-[#0cff81] text-[#04220f]"
                    : "lp-stripes bg-[#062b12] text-white",
                ].join(" ")}
              >
                <h3 className="text-xl leading-tight font-bold whitespace-pre-line">
                  {tile.title}
                </h3>
                <div className="mt-6">
                  <p
                    className={`text-sm leading-relaxed ${accent ? "text-[#0b3d22]" : "text-[#a9c6b7]"}`}
                  >
                    {tile.body}
                  </p>
                  <Icon
                    className={`mt-5 size-9 ${accent ? "text-[#04220f]" : "text-[#0cff81]"}`}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* --------------------------------------------------------- features */}
      <section className="bg-white dark:bg-stone-800 px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            lead="Preparation,"
            accent="never diagnosis."
            sub="Healthflow turns the patient's own words into a structured, source-linked report — and stops there."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="rounded-3xl bg-[#ecf5f0] dark:bg-[#141b19] p-7"
                >
                  <span className="grid size-11 place-items-center rounded-2xl bg-white dark:bg-stone-800 text-[#0a5c2a] dark:text-[#46ffa6] shadow-sm">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-[#07310b] dark:text-[#e6efe9]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                    {feature.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ how it works */}
      <section id="how" className="bg-[#ecf5f0] dark:bg-[#141b19] px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="How it works"
            lead="One link from the clinic"
            accent="to a report the doctor trusts"
            sub="The interview follows the question bank from the moment the patient agrees until the report is assembled. Nothing is collected before consent, and nothing is invented afterwards."
          />

          <div className="mt-14 grid items-center gap-6 lg:grid-cols-[1fr_20rem_1fr]">
            <div className="order-2 grid gap-4 lg:order-none">
              {FLOW_LEFT.map((step) => (
                <article
                  key={step.title}
                  className="rounded-2xl bg-white dark:bg-stone-800 p-5 shadow-sm"
                >
                  <h3 className="text-base font-bold text-[#07310b] dark:text-[#e6efe9]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                    {step.body}
                  </p>
                </article>
              ))}
            </div>

            <div className="relative order-1 lg:order-none">
              <span
                aria-hidden
                className="absolute top-1/2 -left-6 hidden h-px w-[calc(50%_-_3.75rem)] border-t border-dashed border-[#9dc3ad] dark:border-[#3a4f45] lg:block"
              />
              <span
                aria-hidden
                className="absolute top-1/2 -right-6 hidden h-px w-[calc(50%_-_3.75rem)] border-t border-dashed border-[#9dc3ad] dark:border-[#3a4f45] lg:block"
              />
              <span className="mx-auto grid size-36 place-items-center rounded-full bg-[#004349] shadow-[0_24px_60px_-30px_rgb(0_67_73_/_0.9)]">
                <span className="grid size-14 place-items-center rounded-2xl bg-[#0cff81] text-2xl font-extrabold text-[#04220f]">
                  H
                </span>
              </span>
            </div>

            <div className="order-3 grid gap-4">
              {FLOW_RIGHT.map((step) => (
                <article
                  key={step.title}
                  className="rounded-2xl bg-white dark:bg-stone-800 p-5 shadow-sm"
                >
                  <h3 className="text-base font-bold text-[#07310b] dark:text-[#e6efe9]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                    {step.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- templates */}
      <section className="bg-white dark:bg-stone-800 px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="Interview templates"
            lead="Reviewed questions,"
            accent="four languages deep"
            sub="Every question comes from a clinician-reviewed bank, complete in Urdu, Roman Urdu, English and Pashto. The interview never asks a question that is not in the bank."
          />

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATES.map((template) => (
              <article
                key={template.name}
                className="flex flex-col rounded-3xl border border-[#e4eae6] dark:border-[#3a403d] bg-white dark:bg-stone-800 p-5 shadow-[0_18px_40px_-32px_rgb(7_49_11_/_0.5)]"
              >
                <div
                  className={`rounded-2xl p-4 ${template.accent ? "bg-[#004349]" : "bg-[#ecf5f0] dark:bg-[#141b19]"}`}
                >
                  <div className="space-y-2">
                    {[0, 1, 2].map((row) => (
                      <div
                        key={row}
                        className={`h-2.5 rounded-full ${template.accent ? "bg-white/25" : "bg-[#c9ded2] dark:bg-[#2a3a33]"}`}
                        style={{ width: `${88 - row * 22}%` }}
                      />
                    ))}
                  </div>
                  <p
                    className={`mt-4 text-xs font-semibold ${template.accent ? "text-[#0cff81]" : "text-[#0a5c2a] dark:text-[#46ffa6]"}`}
                  >
                    {template.questions}
                  </p>
                </div>

                <h3 className="mt-4 text-base font-bold text-[#07310b] dark:text-[#e6efe9]">
                  {template.name}
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                  {template.detail}
                </p>
                <Link
                  href="/clinic/login"
                  className="hf-btn lp-btn-accent mt-4 hf-btn-block px-4 py-2.5 text-sm font-semibold"
                >
                  See it in the dashboard
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- CTA band */}
      <section className="bg-white dark:bg-stone-800 px-4 pb-6 sm:px-6">
        <div className="lp-arc relative mx-auto max-w-6xl overflow-hidden bg-[#004349] px-6 py-16 text-center sm:py-20">
          <div
            aria-hidden
            className="lp-stripes pointer-events-none absolute -top-10 -right-24 h-72 w-72 rotate-12 rounded-full opacity-40"
          />
          <div
            aria-hidden
            className="lp-stripes pointer-events-none absolute -bottom-16 -left-24 h-72 w-72 -rotate-12 rounded-full opacity-30"
          />

          <div className="relative mx-auto max-w-3xl">
            <h2 className="text-4xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl">
              The report is ready
              <br />
              before the patient arrives.
            </h2>

            <div className="mt-12 grid gap-8 sm:grid-cols-3">
              {STEPS.map((step, index) => (
                <div key={step.title}>
                  <span className="mx-auto grid size-9 place-items-center rounded-full bg-white/10 text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  <p className="mx-auto mt-3 max-w-44 text-sm leading-relaxed text-[#b7cfc6]">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>

            <Link
              href="/clinic/login"
              className="hf-btn lp-btn-accent mt-12 px-8 font-semibold"
            >
              Open the clinic dashboard
              <IconArrow className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ report value */}
      <section id="report" className="bg-[#ecf5f0] dark:bg-[#141b19] px-6 py-20 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-2 lg:items-start">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[#12813b] dark:text-[#46ffa6]">
              <span
                aria-hidden
                className="size-1.5 rounded-full bg-[#0a5c2a] dark:bg-[#46ffa6]"
              />
              Report quality
            </p>
            <h2 className="mt-4 text-4xl leading-[1.08] font-extrabold tracking-tight text-[#07310b] dark:text-[#e6efe9] sm:text-5xl">
              Every line links back to the{" "}
              <span className="text-[#12813b] dark:text-[#46ffa6]">
                patient&apos;s own words
              </span>
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
              The report never guesses. Items are checked against the transcript, and
              anything the patient did not answer is shown as not provided — never filled
              in.
            </p>

            <ul className="mt-8 divide-y divide-[#d5e4db] dark:divide-[#2a3330] border-y border-[#d5e4db] dark:border-[#2a3330]">
              {QUALITY_ROWS.map((row) => (
                <li key={row} className="flex items-center justify-between gap-4 py-4">
                  <span className="text-base font-medium text-[#12241f] dark:text-[#e6efe9]">
                    {row}
                  </span>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#0cff81] text-[#04220f]">
                    <IconCheck className="size-4" />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-3xl bg-white dark:bg-stone-800 p-6 shadow-[0_18px_40px_-32px_rgb(7_49_11_/_0.4)]">
              <p className="text-sm font-medium text-[#57635d] dark:text-[#a9b5af]">
                Source-linked
              </p>
              <p className="mt-2 text-4xl font-extrabold text-[#07310b] dark:text-[#e6efe9]">
                100%
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                of verified items quote the utterance that supports them.
              </p>
            </article>

            <article className="rounded-3xl bg-white dark:bg-stone-800 p-6 shadow-[0_18px_40px_-32px_rgb(7_49_11_/_0.4)]">
              <p className="text-sm font-medium text-[#57635d] dark:text-[#a9b5af]">
                Unanswered
              </p>
              <p className="mt-2 text-4xl font-extrabold text-[#07310b] dark:text-[#e6efe9]">
                0 filled
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                skipped questions are listed as not provided, never inferred.
              </p>
            </article>

            <article className="rounded-3xl bg-[#004349] p-6 text-white sm:col-span-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#0cff81]/15 px-3 py-1 text-xs font-semibold text-[#0cff81]">
                <span aria-hidden className="size-1.5 rounded-full bg-[#0cff81]" />
                Report rule
              </span>
              <p className="mt-4 text-3xl font-extrabold sm:text-4xl">
                <span className="text-[#0cff81]">No diagnosis.</span> No medicine. No
                treatment.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#b7cfc6]">
                Healthflow records reported history only, enforced in the prompt, in the
                guardrails and in the product. Every clinical decision stays with the
                doctor.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- facts strip */}
      <section className="bg-[#004349] px-6 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 text-center sm:grid-cols-4">
          {FACTS.map((fact) => (
            <div key={fact.label}>
              <p className="text-5xl font-extrabold text-[#0cff81]">{fact.value}</p>
              <p className="mt-3 text-xs font-semibold tracking-[0.16em] text-[#b7cfc6] uppercase">
                {fact.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------- guardrails */}
      <section id="guardrails" className="bg-white dark:bg-stone-800 px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="Boundaries"
            lead="What Healthflow"
            accent="will not do"
            sub="These are product requirements, not disclaimers. They are enforced in code, in the model prompt and in every screen the patient sees."
          />

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GUARDRAILS.map((item) => (
              <article
                key={item.title}
                className="rounded-3xl bg-[#ecf5f0] dark:bg-[#141b19] p-6"
              >
                <span className="grid size-10 place-items-center rounded-full bg-[#0cff81] text-[#04220f]">
                  <IconCheck className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#07310b] dark:text-[#e6efe9]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57635d] dark:text-[#a9b5af]">
                  {item.body}
                </p>
              </article>
            ))}
          </div>

          <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-relaxed text-[#7b8781] dark:text-[#9aa7a1]">
            Patients reach an interview only through a single-use link from their clinic.
            Reports are visible only inside that clinic, every correction is recorded, and
            audio is deleted on the clinic&apos;s retention schedule.
          </p>
        </div>
      </section>

      {/* --------------------------------------------------------------- FAQ */}
      <section id="faq" className="bg-[#ecf5f0] dark:bg-[#141b19] px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-4xl">
          <SectionHeading
            lead="Frequently"
            accent="asked questions"
            sub="The questions clinics ask before they pilot Healthflow."
          />

          <div className="mt-12 space-y-4">
            {FAQ.map((item, index) => (
              <details
                key={item.q}
                className="lp-faq rounded-3xl px-6 py-5"
                open={index === 0}
              >
                <summary className="flex cursor-pointer items-center justify-between gap-6 text-base font-bold text-[#07310b] dark:text-[#e6efe9]">
                  {item.q}
                </summary>
                <p className="mt-4 border-t pt-4 text-sm leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ footer */}
      <footer className="lp-arc-top bg-[#004349] px-6 pt-20 pb-10 text-[#b7cfc6]">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Wordmark tone="landing" />
            <p className="mt-5 max-w-56 text-sm leading-relaxed">
              Guiding Patients. Supporting Doctors. Pre-consultation reports for clinics
              in Pakistan.
            </p>
          </div>

          <nav aria-label="Interview">
            <h2 className="text-sm font-bold text-white">Interview</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link href="/i" className="transition hover:text-[#0cff81]">
                  Open your interview
                </Link>
              </li>
              {patientAccountsEnabled() ? (
                <>
                  <li>
                    <Link href="/patient/login" className="transition hover:text-[#0cff81]">
                      Patient sign in
                    </Link>
                  </li>
                  <li>
                    <Link href="/patient/signup" className="transition hover:text-[#0cff81]">
                      Create a patient account
                    </Link>
                  </li>
                </>
              ) : null}
              <li>
                <a href="#how" className="transition hover:text-[#0cff81]">
                  How it works
                </a>
              </li>
              <li>
                <a href="#report" className="transition hover:text-[#0cff81]">
                  What the doctor gets
                </a>
              </li>
              <li>
                <a href="#guardrails" className="transition hover:text-[#0cff81]">
                  Boundaries
                </a>
              </li>
              <li>
                <a href="#faq" className="transition hover:text-[#0cff81]">
                  Questions
                </a>
              </li>
            </ul>
          </nav>

          <nav aria-label="Clinic">
            <h2 className="text-sm font-bold text-white">Clinic</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link href="/clinic/login" className="transition hover:text-[#0cff81]">
                  Clinic sign in
                </Link>
              </li>
              <li>
                <Link href="/clinic" className="transition hover:text-[#0cff81]">
                  Appointments
                </Link>
              </li>
              <li>
                <Link
                  href="/clinic/appointments/new"
                  className="transition hover:text-[#0cff81]"
                >
                  New appointment
                </Link>
              </li>
              <li>
                <Link href="/clinic/metrics" className="transition hover:text-[#0cff81]">
                  Pilot metrics
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className="text-sm font-bold text-white">The boundary</h2>
            <p className="mt-4 text-sm leading-relaxed">
              Healthflow collects reported history only. It does not diagnose, does not
              prescribe and does not treat.
            </p>
            <p className="mt-4 text-sm">
              <span className="text-[#0cff81]">Audio</span> deleted after 7 days ·{" "}
              <span className="text-[#0cff81]">transcripts</span> after 30
            </p>
          </div>
        </div>

        <div className="mx-auto mt-14 flex max-w-6xl flex-col gap-3 border-t border-white/10 pt-6 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Healthflow. All rights reserved.</p>
          <p>Guiding Patients. Supporting Doctors.</p>
        </div>
      </footer>
    </div>
  );
}
