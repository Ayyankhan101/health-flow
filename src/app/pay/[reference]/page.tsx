import PatientPayConfirm from "@/components/PatientPayConfirm";
import { formatMoney } from "@/components/ui";
import { resolveLocale } from "@/i18n/locale";
import { patientCopy } from "@/i18n/patient";
import { requirePatientPage } from "@/lib/server/page-auth";
import { getCheckoutView } from "@/lib/server/payment";
import { isRtl } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/**
 * The checkout behind /pay/[reference] (Phase 5). It exists only for the
 * signed-in patient who owns the payment — a stranger's reference (or a
 * forged one) shows the not-found screen, and a settled checkout shows the
 * Paid screen, so a reload after paying never re-runs the confirm. The
 * provider is the fake one in this environment and says so: the stage is
 * pre-pilot, so pretending real money moves would be dishonest.
 */
export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { reference } = await params;
  const sp = await searchParams;
  const locale = resolveLocale(sp.lang);
  const copy = patientCopy(locale);

  const patient = await requirePatientPage();
  const checkout = await getCheckoutView(patient, reference);

  const shell = (children: React.ReactNode) => (
    <div lang={copy.htmlLang} dir={isRtl(locale) ? "rtl" : "ltr"} className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <div className="hf-card p-6 sm:p-8">{children}</div>
      <footer className="mt-auto pb-2 pt-8 text-center text-xs text-stone-400">
        <p>{copy.footer}</p>
      </footer>
    </div>
  );

  if (!checkout) {
    return shell(
      <>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {copy.payCheckoutTitle}
        </h1>
        <p role="alert" className="mt-3 text-base leading-relaxed text-red-700 dark:text-red-400">
          {copy.errPaymentNotFound}
        </p>
        <p className="mt-6 text-center">
          <a href="/patient" className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
            {copy.backToDashboard}
          </a>
        </p>
      </>,
    );
  }

  if (checkout.status === "succeeded") {
    return shell(
      <>
        <span
          aria-hidden
          className="grid size-12 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-2xl text-emerald-800 dark:text-emerald-300"
        >
          ✓
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {copy.paidLabel}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
          {formatMoney(checkout.amountMinor, checkout.currency, locale)}
        </p>
        <p className="mt-6 text-center">
          <a href="/patient" className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
            {copy.backToDashboard}
          </a>
        </p>
      </>,
    );
  }

  return shell(
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
        {copy.payCheckoutTitle}
      </h1>
      <p className="mt-4 flex items-baseline justify-between gap-3 border-b border-stone-100 pb-4 dark:border-stone-800">
        <span className="text-sm font-medium text-stone-600 dark:text-stone-400">{copy.payFeeLabel}</span>
        <span className="text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {formatMoney(checkout.amountMinor, checkout.currency, locale)}
        </span>
      </p>
      <p className="mt-4 rounded-xl bg-stone-50 p-4 text-xs leading-relaxed text-stone-500 dark:bg-stone-800 dark:text-stone-400">
        {copy.payDemoNote}
      </p>
      <PatientPayConfirm locale={locale} reference={reference} />
      <p className="mt-6 text-center">
        <a href="/patient" className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
          {copy.backToDashboard}
        </a>
      </p>
    </>,
  );
}
