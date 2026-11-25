import "dotenv/config";
import { chromium, type BrowserContext, type Page } from "@playwright/test";
import { Client } from "pg";
import { mkdir } from "node:fs/promises";
import path from "node:path";

/**
 * Captures every user-facing screen at a phone and a desktop width, in both
 * themes — the before/after record for the UI formatting pass.
 *
 *   npm run db:seed          # clean, identical data for every run
 *   npx tsx scripts/screenshots.ts pics/before
 *
 * Runs against a local dev server (default http://127.0.0.1:3055, override
 * with SHOT_BASE_URL). It seeds nothing itself: it completes the seeded
 * patient's interview once (skip turns — no model involved), opens the
 * checkout, and mints one fresh interview invitation per screenshot combo so
 * the consent gate can be photographed before it is granted.
 *
 * Screenshots are full-page at deviceScaleFactor 2 with reduced motion, so
 * the shots are crisp and deterministic.
 */

const BASE_URL = process.env.SHOT_BASE_URL ?? "http://127.0.0.1:3055";
const OUT_DIR = process.argv[2] ?? "pics/before";
const CLINIC_EMAIL = process.env.SEED_EMAIL ?? "admin@bashir.clinic";
const PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";
const PATIENT_EMAIL = process.env.SEED_PATIENT_EMAIL ?? "patient@bashir.clinic";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
  { name: "wide", width: 1536, height: 864 },
] as const;
const THEMES = ["light", "dark"] as const;

/** One appointment whose interview the script completes for report/checkout. */
interface Fixture {
  appointmentId: string;
  patientReportId: string | null;
  clinicReportId: string;
  checkoutPath: string;
  invites: string[];
  cookies: Awaited<ReturnType<BrowserContext["storageState"]>>["cookies"];
}

async function query<T>(sql: string, values: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query(sql, values);
    return result.rows as T[];
  } finally {
    await client.end();
  }
}

/** The signed-in patient's appointment, preferring one without a report yet. */
async function findAppointment(): Promise<string> {
  const rows = await query<{ id: string }>(
    `select a.id from appointment a
       join patient p on p.id = a.patient_id
      where p.account_id is not null
      order by exists (
        select 1 from interview_session s
          join report r on r.interview_session_id = s.id
         where s.appointment_id = a.id
      ) asc, a.scheduled_for
      limit 1`,
  );
  if (!rows[0])
    throw new Error(
      "no appointment for the seeded patient account — run npm run db:seed",
    );
  return rows[0].id;
}

async function findPatientReport(appointmentId: string): Promise<string | null> {
  const rows = await query<{ id: string }>(
    `select r.id from report r
       join interview_session s on s.id = r.interview_session_id
      where s.appointment_id = $1 limit 1`,
    [appointmentId],
  );
  return rows[0]?.id ?? null;
}

async function findClinicReport(): Promise<string> {
  const rows = await query<{ id: string }>(
    `select id from report order by assembled_at limit 1`,
  );
  if (!rows[0]) throw new Error("no report found — run npm run db:seed");
  return rows[0].id;
}

async function findCheckoutReference(appointmentId: string): Promise<string | null> {
  const rows = await query<{ provider_reference: string }>(
    `select provider_reference from payment where appointment_id = $1 limit 1`,
    [appointmentId],
  );
  return rows[0]?.provider_reference ?? null;
}

/**
 * Brings the fixture to the state the patient screens need: a finished
 * interview (report assembled) and an open checkout. Skip turns are an
 * explicit intent — no model runs, so this is a few seconds.
 */
async function prepareFixture(context: BrowserContext): Promise<void> {
  const request = context.request;
  const signIn = async (url: string, email: string) => {
    const response = await request.post(`${BASE_URL}${url}`, {
      data: { email, password: PASSWORD },
    });
    if (!response.ok())
      throw new Error(`${url} failed: ${response.status()} ${await response.text()}`);
  };
  await signIn("/api/patient/login", PATIENT_EMAIL);
  await signIn("/api/auth/login", CLINIC_EMAIL);

  const appointmentId = await findAppointment();
  let reportId = await findPatientReport(appointmentId);

  if (!reportId) {
    const draft = await request.post(`${BASE_URL}/api/patient/drafts`, {
      data: { appointmentId, templateId: "general", locale: "en" },
    });
    if (!draft.ok())
      throw new Error(`openDraft failed: ${draft.status()} ${await draft.text()}`);
    const { path: draftPath } = (await draft.json()) as { path: string };
    const token = draftPath.split("/i/")[1];

    const consent = await request.post(`${BASE_URL}/api/interview/${token}/consent`, {
      data: { locale: "en" },
    });
    if (!consent.ok())
      throw new Error(`consent failed: ${consent.status()} ${await consent.text()}`);

    for (let step = 0; step < 30; step += 1) {
      const turn = await request.post(`${BASE_URL}/api/interview/${token}/turn`, {
        data: { intent: "skip" },
      });
      if (!turn.ok())
        throw new Error(`turn failed: ${turn.status()} ${await turn.text()}`);
      const body = (await turn.json()) as { view?: { completed?: boolean } };
      if (body.view?.completed) break;
    }
    reportId = await findPatientReport(appointmentId);
    if (!reportId) throw new Error("interview finished but no report appeared");
  }

  const existingReference = await findCheckoutReference(appointmentId);
  let checkoutPath: string;
  if (existingReference) {
    checkoutPath = `/pay/${existingReference}`;
  } else {
    const payment = await request.post(`${BASE_URL}/api/patient/payments`, {
      data: { appointmentId },
    });
    if (!payment.ok())
      throw new Error(`startPayment failed: ${payment.status()} ${await payment.text()}`);
    checkoutPath = ((await payment.json()) as { path: string }).path;
  }

  // One fresh invitation per screenshot combo: consent can only be granted
  // once per session, and every combo photographs the gate before granting it.
  const invites: string[] = [];
  for (let index = 0; index < VIEWPORTS.length * THEMES.length; index += 1) {
    const scheduledFor = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const created = await request.post(`${BASE_URL}/api/clinic/appointments`, {
      data: {
        patientName: `Screenshot Patient ${index + 1}`,
        scheduledFor,
        templateId: "general",
        locale: "en",
      },
    });
    if (!created.ok())
      throw new Error(
        `createAppointment failed: ${created.status()} ${await created.text()}`,
      );
    const { inviteUrl } = (await created.json()) as { inviteUrl: string };
    invites.push(new URL(inviteUrl).pathname);
  }

  const state = await context.storageState();
  Object.assign(fixtureCache, {
    appointmentId,
    patientReportId: reportId,
    clinicReportId: await findClinicReport(),
    checkoutPath,
    invites,
    cookies: state.cookies,
  } satisfies Fixture);
}

const fixtureCache = {} as Fixture;

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("load").catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(250);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`), fullPage: true });
  console.log(`  ✓ ${name}`);
}

/** Captures the six guest screens before any session cookie exists. */
async function guestScreens(page: Page, prefix: string): Promise<void> {
  await page.goto(`${BASE_URL}/`);
  await settle(page);
  await shot(page, `${prefix}-landing`);

  await page.goto(`${BASE_URL}/patient/login`);
  await settle(page);
  await shot(page, `${prefix}-patient-login`);

  await page.goto(`${BASE_URL}/patient/signup`);
  await settle(page);
  await shot(page, `${prefix}-patient-signup`);

  await page.goto(`${BASE_URL}/patient/verify?email=shot%40example.com`);
  await settle(page);
  await shot(page, `${prefix}-patient-verify`);

  await page.goto(`${BASE_URL}/clinic/login`);
  await settle(page);
  await shot(page, `${prefix}-clinic-login`);
}

/**
 * The interview through all four of its states on a fresh invitation:
 * intro modal → consent gate → question one → completed.
 */
async function interviewScreens(
  page: Page,
  prefix: string,
  invitePath: string,
): Promise<void> {
  await page.goto(`${BASE_URL}${invitePath}`);
  const intro = page.getByRole("dialog");
  await intro.waitFor({ state: "visible", timeout: 10_000 });
  await settle(page);
  await shot(page, `${prefix}-interview-intro`);

  await intro.getByRole("button", { name: "Skip" }).click();
  await intro.waitFor({ state: "hidden", timeout: 10_000 });
  await page.getByRole("heading", { name: "Before we start" }).waitFor();
  await settle(page);
  await shot(page, `${prefix}-interview-consent`);

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Start the interview" }).click();
  await page.getByText(/^Question 1 of \d+$/).waitFor({ timeout: 15_000 });
  await settle(page);
  await shot(page, `${prefix}-interview-question`);

  const completed = page.getByRole("heading", {
    name: "Thank you — your report is ready",
  });
  for (let step = 0; step < 30; step += 1) {
    if (await completed.isVisible().catch(() => false)) break;
    await page.getByRole("button", { name: "Skip this question" }).click();
    await completed
      .waitFor({ state: "visible", timeout: 10_000 })
      .catch(() => page.getByText(/^Question \d+ of \d+$/).waitFor({ timeout: 10_000 }));
  }
  await completed.waitFor({ timeout: 15_000 });
  await settle(page);
  await shot(page, `${prefix}-interview-completed`);
}

/** Signed-in patient screens: dashboard, own report, open checkout. */
async function patientScreens(page: Page, prefix: string): Promise<void> {
  await page.goto(`${BASE_URL}/patient`);
  await settle(page);
  await shot(page, `${prefix}-patient-dashboard`);

  await page.goto(`${BASE_URL}/patient/reports/${fixtureCache.patientReportId}`);
  await settle(page);
  await shot(page, `${prefix}-patient-report`);

  await page.goto(`${BASE_URL}${fixtureCache.checkoutPath}`);
  await settle(page);
  await shot(page, `${prefix}-patient-checkout`);
}

/** Signed-in clinic screens; the first-run tour is dismissed if it mounts. */
async function clinicScreens(page: Page, prefix: string): Promise<void> {
  await page.goto(`${BASE_URL}/clinic`);
  const tour = page.getByRole("dialog");
  const tourShown = await tour
    .waitFor({ state: "visible", timeout: 3_000 })
    .then(() => true)
    .catch(() => false);
  if (tourShown) await tour.getByRole("button", { name: "Skip tour" }).click();
  await settle(page);
  await shot(page, `${prefix}-clinic-dashboard`);

  await page.goto(`${BASE_URL}/clinic/appointments/${fixtureCache.appointmentId}`);
  await settle(page);
  await shot(page, `${prefix}-clinic-appointment`);

  await page.goto(`${BASE_URL}/clinic/reports/${fixtureCache.clinicReportId}`);
  await settle(page);
  await shot(page, `${prefix}-clinic-report`);

  await page.goto(`${BASE_URL}/clinic/metrics`);
  await settle(page);
  await shot(page, `${prefix}-clinic-metrics`);
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });

  const health = await fetch(`${BASE_URL}/api/health`).catch(() => null);
  if (!health?.ok) throw new Error(`no dev server at ${BASE_URL} — run npm run dev`);

  const browser = await chromium.launch();
  try {
    // One sign-in pair for the whole run; the cookies are copied into each
    // combo context so the guest screens can still be shot cookie-free first.
    const authContext = await browser.newContext();
    await prepareFixture(authContext);
    await authContext.close();
    console.log(
      `fixture ready: report=${fixtureCache.patientReportId} checkout=${fixtureCache.checkoutPath}`,
    );

    let combo = 0;
    for (const viewport of VIEWPORTS) {
      for (const theme of THEMES) {
        const prefix = `${viewport.name}-${theme}`;
        console.log(`${prefix}:`);
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: theme,
          reducedMotion: "reduce",
          deviceScaleFactor: 2,
        });
        await context.addInitScript((stored) => {
          try {
            localStorage.setItem("healthflow-theme", stored);
          } catch {
            /* storage may be unavailable; the OS preference still applies */
          }
        }, theme);

        const page = await context.newPage();
        await guestScreens(page, prefix);
        await context.addCookies(fixtureCache.cookies);
        await interviewScreens(page, prefix, fixtureCache.invites[combo]);
        await patientScreens(page, prefix);
        await clinicScreens(page, prefix);
        await context.close();
        combo += 1;
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`\n${VIEWPORTS.length * THEMES.length * 16} screenshots in ${OUT_DIR}/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
