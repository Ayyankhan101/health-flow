import { expect, test, type Page } from "@playwright/test";
import {
  COMPLETED_TITLE,
  dismissDoctorTour,
  signInViaApi,
  startInterview,
} from "./helpers";

/**
 * One whole user journey with real answers, so the language model behind the
 * interview does real work: sign up, book, answer the AI interview, pay, read
 * the report; then the doctor reads it, reviews it and adds a meeting link,
 * and the patient sees the join button.
 *
 * It writes real rows (a new account, appointment, session, payment, report) to
 * whichever server it targets, so it only runs when asked:
 *   E2E_JOURNEY=1 [E2E_BASE_URL=http://host:3055] [JOURNEY_SHOTS=dir] \
 *     npx playwright test e2e/journey.spec.ts
 */
test.skip(!process.env.E2E_JOURNEY, "set E2E_JOURNEY=1 to run (writes real data)");
test.describe.configure({ mode: "serial" });
// A wrong selector should fail in 30 s, not wait out the whole test timeout.
test.use({ actionTimeout: 30_000 });
// JOURNEY_MOBILE=1 runs the same journey on a phone-sized screen.
if (process.env.JOURNEY_MOBILE) test.use({ viewport: { width: 390, height: 844 } });

const SHOTS = process.env.JOURNEY_SHOTS;

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

function tomorrowLocal(): string {
  const when = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}T${pad(when.getHours())}:${pad(when.getMinutes())}`;
}

/** What a real patient would say, keyed by the question being asked. */
const ANSWERS: Array<{ when: RegExp; choice?: string; scale?: number; text?: string }> = [
  { when: /main problem is/i, text: "I have had a bad headache and I feel dizzy" },
  {
    when: /When did this problem start/i,
    text: "It started three days ago in the evening",
  },
  { when: /How long has it been going on/i, text: "About three days now" },
  { when: /getting better, staying the same/i, choice: "Getting worse" },
  { when: /Is there any pain/i, choice: "Yes" },
  {
    when: /Where do you feel the pain/i,
    text: "In the front of my head and behind my eyes",
  },
  { when: /scale of 0 to 10/i, scale: 7 },
  {
    when: /anything else, such as fever/i,
    text: "Some dizziness and I feel sick in the morning",
  },
  { when: /What medicines are you taking/i, text: "Panadol twice a day" },
  { when: /allergy/i, text: "No allergies that I know of" },
  { when: /long-term illness or surgery/i, choice: "No", text: "No long-term illness and no surgery" },
  { when: /already seen a doctor/i, choice: "No", text: "No, this is the first time" },
  { when: /anything else you want the doctor to know/i, text: "No, thank you" },
];

async function answerCurrentQuestion(page: Page, rephrase: boolean): Promise<string> {
  const heading = (await page.locator("main h1").first().innerText()).trim();
  const plan = ANSWERS.find((entry) => entry.when.test(heading));

  if (plan?.scale !== undefined) {
    await page.getByRole("button", { name: String(plan.scale), exact: true }).click();
  } else if (plan?.choice && (await page.getByRole("button", { name: plan.choice, exact: true }).count()) > 0) {
    await page.getByRole("button", { name: plan.choice, exact: true }).click();
  } else {
    const text = plan?.text ?? "It comes and goes, I am not sure.";
    // Yes/No and scale questions fold the typing box away until asked for.
    const other = page.getByRole("button", { name: /Something else/ });
    if (await other.isVisible()) await other.click();
    await page.getByLabel("Type instead").fill(rephrase ? `To be clear: ${text}` : text);
    await page.getByRole("button", { name: "Send answer" }).click();
  }
  return heading;
}

const stamp = Date.now();
// The doctor sees only the first name (booking.ts), so make it unique per run.
const firstName = `Journey${stamp}`;
const patientName = `${firstName} Patient`;
const patientEmail = `journey-${stamp}@example.test`;
const patientPassword = "journey-passphrase-123";
const meetingUrl = `https://meet.example.com/healthflow-${stamp}`;

test("patient signs up, books, answers the AI interview, pays and reads the report", async ({
  page,
}) => {
  test.setTimeout(600_000);

  await test.step("sign up lands signed in (no code step)", async () => {
    await page.goto("/patient/signup");
    await shot(page, "01-signup");
    await page.getByLabel("Your name").fill(patientName);
    await page.getByLabel("E-mail").fill(patientEmail);
    await page.getByLabel("Password", { exact: true }).fill(patientPassword);
    // The show/hide control reveals what was typed.
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
      "type",
      "text",
    );
    await page.getByRole("button", { name: "Hide password" }).click();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByRole("heading", { name: `Welcome, ${patientName}` }),
    ).toBeVisible();
    await shot(page, "02-dashboard-empty");
  });

  await test.step("empty state points to booking; books Dr. Omar Siddiqui", async () => {
    await expect(page.getByRole("link", { name: "Book an appointment" })).toBeVisible();
    await page.getByLabel("Doctor").selectOption({ label: "Dr. Omar Siddiqui" });
    await page.getByLabel("Date and time").fill(tomorrowLocal());
    await page.getByRole("button", { name: "Book", exact: true }).click();
    await expect(page.locator('p[role="status"]')).toHaveText(/booked for/);
    await shot(page, "03-booked");
  });

  await test.step("starts the AI draft and answers every question", async () => {
    await page.getByRole("button", { name: "Start the draft" }).click();
    await page.waitForURL(/\/i\//);
    await startInterview(page, new URL(page.url()).pathname);
    await shot(page, "04-first-question");

    const completed = page.getByRole("heading", { name: COMPLETED_TITLE });
    const hint = page
      .locator('p[role="status"]')
      .filter({ hasText: /could not record|record nahi|درج نہیں|ثبت نه/ });
    let retries = 0;
    for (let step = 0; step < 60; step += 1) {
      if (await completed.isVisible()) break;
      // Between questions the card is briefly gone: wait for the box, don't race it.
      const answerable =
        (await page.getByLabel("Type instead").isVisible()) ||
        (await page.getByRole("button", { name: /Something else/ }).isVisible());
      if (!answerable) {
        await page.waitForTimeout(500);
        continue;
      }
      const before = await answerCurrentQuestion(page, retries > 0);
      // The real model extracts each answer; allow it time per turn. The turn
      // ends with a new question, completion, or the re-ask hint.
      await expect
        .poll(
          async () => {
            if (await completed.isVisible()) return "done";
            if (await hint.isVisible()) return "reasked";
            const now = (
              await page
                .locator("main h1")
                .first()
                .innerText()
                .catch(() => before)
            ).trim();
            return now !== before ? "next" : "waiting";
          },
          { timeout: 120_000, intervals: [500, 1000, 2000] },
        )
        .not.toBe("waiting");
      if (await hint.isVisible()) {
        await shot(page, `05b-reask-hint-${step}`);
        if (retries >= 1) {
          // A real patient who is not understood twice skips and moves on.
          await page.getByRole("button", { name: "Skip this question" }).click();
          retries = 0;
        } else {
          retries += 1;
        }
      } else {
        retries = 0;
      }
      if (step === 2) await shot(page, "05-mid-interview");
    }
    await expect(completed).toBeVisible();
    await shot(page, "06-completed");
  });

  await test.step("pays the demo checkout", async () => {
    await page.getByRole("link", { name: "Back to your dashboard" }).click();
    await expect(page.getByText("Draft ready")).toBeVisible();
    // A fresh draft shows "Pay"; "Continue payment" only once one was started.
    await page.getByRole("button", { name: /^(Pay|Continue payment)$/ }).click();
    await page.waitForURL(/\/pay\//);
    await shot(page, "07-checkout");
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    await page.waitForURL(/\/patient$/);
    await expect(page.getByText("Paid", { exact: true })).toBeVisible();
    await shot(page, "08-paid");
  });

  await test.step("reads the report built from their own words", async () => {
    await page.getByRole("link", { name: "View report" }).click();
    await page.waitForURL(/\/patient\/reports\//);
    await expect(page.getByText(/headache/i).first()).toBeVisible();
    await expect(page.getByText(/not a diagnosis/i).first()).toBeVisible();

    // Every question was answered, so nothing may read "Not provided" (the model
    // once misread "No, thank you" as a skip).
    await expect(page.getByText("Not provided", { exact: true })).toHaveCount(0);
    // The value must belong to the question (the model once copied an earlier
    // answer, "Some dizziness", into Allergies under the right quote).
    const allergies = page
      .getByText("Allergies", { exact: true })
      .first()
      .locator("xpath=following-sibling::p[1]");
    await expect(allergies).not.toContainText(/dizz/i);
    await expect(page.getByText("No allergies that I know of").first()).toBeVisible();
    await shot(page, "09-patient-report");
  });

  await test.step("theme toggle switches and is remembered", async () => {
    await page.goto("/patient");
    const html = page.locator("html");
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(html).toHaveClass(/dark/);
    await shot(page, "10-dark-dashboard");
    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(html).not.toHaveClass(/dark/);
  });
});

test("doctor reviews the report and adds a meeting link; the patient can join only after the doctor's go-ahead", async ({
  page,
  browser,
}) => {
  await test.step("doctor sees the new report and reviews it", async () => {
    await signInViaApi(page.request);
    await page.goto("/clinic");
    await dismissDoctorTour(page);
    const row = page.locator("li", { hasText: firstName });
    await expect(row.getByText("Report ready")).toBeVisible();
    await shot(page, "11-clinic-dashboard");
    await row.getByRole("link", { name: "Open report" }).click();
    await expect(page.getByText(/headache/i).first()).toBeVisible();
    await shot(page, "12-clinic-report");
    await page.getByRole("button", { name: "Mark as reviewed" }).click();
    await expect(page.getByText("Reviewed", { exact: true }).first()).toBeVisible();
  });

  const patientContext = await browser.newContext();
  const patientPage = await patientContext.newPage();

  await test.step("doctor saves the meeting link; the patient still sees a disabled Join", async () => {
    await page.goto("/clinic");
    const row = page.locator("li", { hasText: firstName });
    await row.getByRole("link", { name: "Appointment" }).click();
    await page.getByLabel(/meeting/i).fill(meetingUrl);
    await page.getByRole("button", { name: /save/i }).click();
    await expect(page.getByText(/saved|attached|updated/i).first()).toBeVisible();
    // The doctor can see the patient has paid, and has not opened the meeting yet.
    await expect(page.getByText("paid", { exact: true })).toBeVisible();
    await expect(page.getByText("not open", { exact: true })).toBeVisible();
    await shot(page, "13-meeting-link");

    const login = await patientPage.request.post("/api/patient/login", {
      data: { email: patientEmail, password: patientPassword },
    });
    expect(login.ok()).toBe(true);
    await patientPage.goto("/patient");
    // Disabled: no link at all, and a note that the doctor will open it.
    await expect(patientPage.getByRole("link", { name: "Join meeting" })).toHaveCount(0);
    await expect(patientPage.getByText("Your doctor will open the meeting here")).toBeVisible();
    await expect(patientPage.locator('[aria-disabled="true"]', { hasText: "Join meeting" })).toBeVisible();
    await shot(patientPage, "14a-patient-waiting");
  });

  await test.step("doctor gives the go-ahead; the patient's Join becomes active", async () => {
    await page.getByRole("button", { name: "Let the patient join" }).click();
    await expect(page.getByText("open, the patient can join")).toBeVisible();
    await expect(page.getByRole("button", { name: "Close the meeting" })).toBeVisible();

    // No reload: the waiting dashboard re-checks on its own (about every 20 s).
    await expect(patientPage.getByRole("link", { name: "Join meeting" })).toHaveAttribute(
      "href",
      meetingUrl,
      { timeout: 60_000 },
    );
    await expect(patientPage.getByText("Your doctor will open the meeting here")).toHaveCount(0);
    await shot(patientPage, "14b-patient-join");
  });

  await test.step("closing the meeting takes Join away again", async () => {
    await page.getByRole("button", { name: "Close the meeting" }).click();
    await expect(page.getByRole("button", { name: "Let the patient join" })).toBeVisible();
    await patientPage.reload();
    await expect(patientPage.getByRole("link", { name: "Join meeting" })).toHaveCount(0);
    await patientContext.close();
  });
});
