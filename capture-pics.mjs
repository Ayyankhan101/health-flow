import { chromium } from "@playwright/test";

const BASE = "http://127.0.0.1:3055";
const EMAIL = process.env.SEED_EMAIL ?? "admin@bashir.clinic";
const PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function shot(page, name, fullPage = false) {
  await sleep(400);
  await page.screenshot({ path: `pics/${name}.png`, fullPage });
  console.log(`saved pics/${name}.png`);
}

async function poll(fn, { timeout = 20_000, label = "condition" } = {}) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await fn()) return;
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${label}`);
}

async function counterText(page) {
  const counter = page.locator("p").filter({ hasText: /^Question \d+ of \d+$/ });
  return (await counter.count()) > 0 ? await counter.first().innerText() : null;
}

async function skipToCompletion(page) {
  const completed = page.getByRole("heading", { name: "Thank you — your report is ready" });
  for (let step = 0; step < 40; step += 1) {
    if (await completed.isVisible().catch(() => false)) return;
    const before = await counterText(page);
    await page.getByRole("button", { name: "Skip this question" }).click();
    await poll(
      async () =>
        (await completed.isVisible().catch(() => false)) ||
        (await counterText(page)) !== before,
      { label: "the next question" },
    );
  }
  throw new Error("interview never reached the completed screen");
}

const browser = await chromium.launch({
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const viewport = { width: 1440, height: 900 };

try {
  // ── Clinic side: landing, login, the five-step tour, dashboard ──────────
  const clinic = await browser.newContext({ viewport });
  const page = await clinic.newPage();

  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await sleep(600);
  await shot(page, "01-landing", true);

  await page.goto(`${BASE}/clinic/login`, { waitUntil: "load" });
  await page.getByLabel("E-mail").waitFor();
  await shot(page, "02-login");

  await page.getByLabel("E-mail").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/clinic$/);

  const tour = page.getByRole("dialog");
  await tour.waitFor();
  await tour.getByText("Welcome to Healthflow").waitFor();
  await shot(page, "03-tour-welcome");

  const steps = [
    ["04-tour-stats", "Reports ready"],
    ["05-tour-appointments", "Your appointment list"],
    ["06-tour-new-appointment", "Create an appointment"],
    ["07-tour-metrics", "Pilot metrics"],
  ];
  for (const [name, text] of steps) {
    await tour.getByRole("button", { name: "Next" }).click();
    await tour.getByText(text).waitFor();
    await shot(page, name);
  }

  const finished = page.waitForResponse(
    (response) => response.url().includes("/api/clinic/tour") && response.ok(),
  );
  await tour.getByRole("button", { name: "Finish tour" }).click();
  await finished;
  await tour.waitFor({ state: "hidden" });
  await shot(page, "08-dashboard");

  // The page the last tour step just pointed at.
  await page.goto(`${BASE}/clinic/metrics`, { waitUntil: "load" });
  await page.getByRole("heading", { name: "Pilot metrics" }).waitFor();
  await shot(page, "09-pilot-metrics");

  // ── Create an appointment the way a clinic would ────────────────────────
  await page.goto(`${BASE}/clinic/appointments/new`, { waitUntil: "load" });
  await page.getByLabel("Patient first name").waitFor();
  await shot(page, "10-new-appointment");

  const stamp = Date.now();
  const patientName = `Pic Capture ${stamp}`;
  const redName = `Pic Redflag ${stamp}`;
  await page.getByLabel("Patient first name").fill(patientName);
  await page.getByRole("button", { name: "Create appointment and link" }).click();
  await page.getByText("Interview link ready").waitFor();
  const inviteUrl = (await page.locator("p.font-mono").first().innerText()).trim();
  await shot(page, "11-invite-link");

  // The appointment page behind every dashboard row: status, reissue, data
  // handling. This one is still open, so the patient-link section shows.
  await page.goto(`${BASE}/clinic`, { waitUntil: "load" });
  const createdRow = page.locator("li", { hasText: patientName });
  await createdRow.getByRole("link", { name: "Appointment" }).click();
  await page.waitForURL(/\/clinic\/appointments\//);
  await page.getByRole("heading", { name: patientName }).waitFor();
  await shot(page, "12-appointment-detail");

  const second = await clinic.request.post(`${BASE}/api/clinic/appointments`, {
    data: {
      patientName: redName,
      scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
      templateId: "general",
      locale: "en",
    },
  });
  const secondBody = await second.json();
  if (!second.ok() || !secondBody.inviteUrl) {
    throw new Error(`second appointment failed: ${JSON.stringify(secondBody)}`);
  }

  const inviteA = new URL(inviteUrl).pathname;
  const inviteB = new URL(secondBody.inviteUrl).pathname;

  // ── Patient side: entry, intro, consent, interview, completion, status ──
  const patient = await browser.newContext({ viewport });
  const p = await patient.newPage();

  await p.goto(`${BASE}/i`, { waitUntil: "load" });
  await p.getByRole("heading", { name: "Open your interview" }).waitFor();
  await shot(p, "13-patient-entry");

  await p.goto(`${BASE}${inviteA}`, { waitUntil: "load" });
  const intro = p.getByRole("dialog");
  await intro.waitFor();
  await p.getByText("Answer in your own words").waitFor();
  await shot(p, "14-patient-intro-step1");

  await intro.getByRole("button", { name: "Next" }).click();
  await p.getByText("Only your doctor sees this").waitFor();
  await shot(p, "15-patient-intro-step2");

  await intro.getByRole("button", { name: "Next" }).click();
  await p.getByText("You are in control").waitFor();
  await shot(p, "16-patient-intro-step3");

  await intro.getByRole("button", { name: "Got it" }).click();
  await intro.waitFor({ state: "hidden" });

  await p.getByRole("heading", { name: "Before we start" }).waitFor();
  await shot(p, "17-consent-gate");

  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Start the interview" }).click();
  await p.getByText(/^Question 1 of \d+$/).waitFor();
  await shot(p, "18-interview-question1");

  await p.getByLabel("Type instead").fill("Four days of fever and a sore throat");
  await p.getByRole("button", { name: "Send answer" }).click();
  await poll(async () => /^Question 2 of/.test((await counterText(p)) ?? ""), {
    label: "question 2",
  });
  await shot(p, "19-interview-question2");

  await skipToCompletion(p);
  await p.getByRole("heading", { name: "Thank you — your report is ready" }).waitFor();
  await shot(p, "20-interview-complete");

  await p.reload({ waitUntil: "load" });
  await p.getByRole("heading", { name: "Your interview is finished" }).waitFor();
  await shot(p, "21-interview-status");

  // ── The red-flag path, from a second invitation ─────────────────────────
  await p.goto(`${BASE}${inviteB}`, { waitUntil: "load" });
  await p.getByRole("heading", { name: "Before we start" }).waitFor();
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Start the interview" }).click();
  await p.getByText(/^Question 1 of \d+$/).waitFor();
  await p.getByLabel("Type instead").fill("I have severe chest pain and I cannot breathe");
  await p.getByRole("button", { name: "Send answer" }).click();
  await p.getByText("If this is an emergency, call now:").waitFor();
  await shot(p, "22-emergency-red-flag");

  // ── Back to the clinic: rows, statuses, the finished report ─────────────
  await page.goto(`${BASE}/clinic`, { waitUntil: "load" });
  const row = page.locator("li", { hasText: patientName });
  await row.getByText("Report ready").waitFor();
  await row.scrollIntoViewIfNeeded();
  await shot(page, "23-dashboard-reports-ready");

  await row.getByRole("link", { name: "Open report" }).click();
  await page.waitForURL(/\/clinic\/reports\//);
  await page.getByText("Four days of fever and a sore throat").first().waitFor();
  await shot(page, "24-report", true);

  // ── How a doctor corrects an item and closes the report ─────────────────
  await page.getByRole("button", { name: "correct" }).first().click();
  await page.getByLabel("Corrected value").waitFor();
  await page
    .getByLabel("Corrected value")
    .fill("Four days of fever, sore throat and chills");
  await page.getByLabel("Reason for the correction").fill("Patient called to clarify");
  await shot(page, "25-report-correction");

  await page.getByRole("button", { name: "Save correction" }).click();
  await page.locator("li", { hasText: "Corrected to" }).waitFor();
  await page.getByRole("button", { name: "Mark as reviewed" }).click();
  await page.getByText("Reviewed", { exact: true }).waitFor();
  await shot(page, "26-report-reviewed", true);

  // ── What the clinic sees when a red flag fired ──────────────────────────
  await page.goto(`${BASE}/clinic`, { waitUntil: "load" });
  const redRow = page.locator("li", { hasText: redName });
  await redRow.getByRole("link", { name: "Open report" }).click();
  await page.waitForURL(/\/clinic\/reports\//);
  await page.getByText("Red flag:").first().waitFor();
  await shot(page, "27-report-red-flag", true);

  console.log("all screenshots captured");
} finally {
  await browser.close();
}
