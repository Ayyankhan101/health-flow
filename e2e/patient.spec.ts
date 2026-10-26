import { expect, test, type Page } from "@playwright/test";
import {
  COMPLETED_TITLE,
  STATUS_TITLE,
  STOPPED_TITLE,
  createInvite,
  questionCounter,
  signInViaApi,
  startInterview,
} from "./helpers";

/**
 * Skips every remaining question until the interview closes itself.
 * Waits after each click so the run cannot outrun the server.
 */
async function skipToCompletion(page: Page): Promise<void> {
  const completed = page.getByRole("heading", { name: COMPLETED_TITLE });

  for (let step = 0; step < 30; step += 1) {
    if (await completed.isVisible()) return;

    const before = await questionCounter(page).innerText();
    await page.getByRole("button", { name: "Skip this question" }).click();

    await expect
      .poll(
        async () => {
          if (await completed.isVisible()) return true;
          const counter = questionCounter(page);
          return (await counter.count()) > 0 && (await counter.innerText()) !== before;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
  }

  throw new Error("interview never reached the completed screen");
}

test("consent-gates, records an answer and completes the interview", async ({
  page,
}) => {
  const stamp = Date.now();
  const patientName = `E2E Flow ${stamp}`;
  const complaint = "Three days of headache";

  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  await startInterview(page, invitePath);

  // Answer the first question for real, then confirm the engine moved on.
  await page.getByLabel("Type instead").fill(complaint);
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(questionCounter(page)).toHaveText(/^Question 2 of \d+$/);
  await expect(page.getByPlaceholder("Type your answer here")).toHaveValue("");

  await skipToCompletion(page);
  await expect(page.getByRole("heading", { name: COMPLETED_TITLE })).toBeVisible();

  // Reopening the same single-use link shows the patient status screen:
  // the interview is over and the report was delivered.
  await page.reload();
  await expect(page.getByRole("heading", { name: STATUS_TITLE })).toBeVisible();
  await expect(page.getByText(/There is nothing more to do here/)).toBeVisible();

  // The doctor now has a report containing the patient's own words.
  await page.goto("/clinic");
  const row = page.locator("li", { hasText: patientName });
  await expect(row.getByText("Report ready")).toBeVisible();
  await row.getByRole("link", { name: "Open report" }).click();

  await expect(page).toHaveURL(/\/clinic\/reports\//);
  await expect(page.getByText(complaint).first()).toBeVisible();
  await expect(page.getByText(/not a diagnosis/i).first()).toBeVisible();
});

test("raises an emergency red flag, stops the interview and reaches the doctor", async ({
  page,
}) => {
  const stamp = Date.now();
  const patientName = `E2E Red Flag ${stamp}`;
  const complaint = "I have severe chest pain and I cannot breathe";

  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  await startInterview(page, invitePath);
  await page.getByLabel("Type instead").fill(complaint);
  await page.getByRole("button", { name: "Send answer" }).click();

  // The patient is told to seek emergency care instead of the next question.
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert.getByText("Emergency", { exact: true })).toBeVisible();
  await expect(page.getByText("If this is an emergency, call now:")).toBeVisible();
  await expect(page.getByText(/1122/)).toBeVisible();
  await expect(questionCounter(page)).toHaveCount(0);

  // The clinic sees the escalation and the report carrying the complaint.
  await page.goto("/clinic");
  const row = page.locator("li", { hasText: patientName });
  await expect(row.getByText("Escalated")).toBeVisible();
  await row.getByRole("link", { name: "Open report" }).click();

  await expect(page).toHaveURL(/\/clinic\/reports\//);
  await expect(page.getByText("Red flag: chest pain (emergency)")).toBeVisible();
  await expect(page.getByText(complaint).first()).toBeVisible();

  // Reopening the link repeats the delivery status and the emergency numbers.
  await page.goto(invitePath);
  await expect(page.getByRole("heading", { name: STATUS_TITLE })).toBeVisible();
  await expect(page.getByText(/asked to seek urgent care/)).toBeVisible();
  await expect(page.getByText(/1122/)).toBeVisible();
});

test("lets the patient stop the interview and records a completion", async ({
  page,
}) => {
  page.on("dialog", (dialog) => void dialog.accept());
  const stamp = Date.now();
  const patientName = `E2E Stop ${stamp}`;

  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  await startInterview(page, invitePath);
  await page.getByLabel("Type instead").fill("Two days of stomach pain");
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(questionCounter(page)).toHaveText(/^Question 2 of \d+$/);

  // Stop closes the interview and records it as abandoned with a report.
  await page.getByRole("button", { name: "Stop the interview" }).click();
  await expect(page.getByRole("heading", { name: STOPPED_TITLE })).toBeVisible();

  // Reopening the link shows the stop status, not a live interview.
  await page.reload();
  await expect(page.getByRole("heading", { name: STOPPED_TITLE })).toBeVisible();

  // The clinic sees the stop as a terminal state.
  await page.goto("/clinic");
  const row = page.locator("li", { hasText: patientName });
  await expect(row.getByText("Stopped early")).toBeVisible();
  await row.getByRole("link", { name: "Open report" }).click();
  await expect(page.getByText("Two days of stomach pain").first()).toBeVisible();
});

test("walks a first-time patient through the intro once, and lets them reopen it", async ({
  page,
}) => {
  const patientName = `E2E Intro ${Date.now()}`;
  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  await page.goto(invitePath);
  const intro = page.getByRole("dialog");
  await expect(intro).toBeVisible();
  await expect(intro.getByText("Answer in your own words")).toBeVisible();

  await intro.getByRole("button", { name: "Next" }).click();
  await expect(intro.getByText("Only your doctor sees this")).toBeVisible();
  await intro.getByRole("button", { name: "Next" }).click();
  await expect(intro.getByText("You are in control")).toBeVisible();
  await intro.getByRole("button", { name: "Got it" }).click();
  await expect(intro).toBeHidden();

  // The consent gate is now free to use.
  await expect(page.getByRole("heading", { name: "Before we start" })).toBeVisible();

  // The same browser does not see the intro again, but can reopen it —
  // from the first step, so the patient can read it in their own language.
  await page.reload();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "How this works" }).click();
  await expect(intro).toBeVisible();
  await expect(intro.getByText("Answer in your own words")).toBeVisible();
  await intro.getByRole("button", { name: "Skip" }).click();
  await expect(intro).toBeHidden();
  await expect(page.getByRole("button", { name: "How this works" })).toBeVisible();
});
