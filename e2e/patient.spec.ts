import { expect, test } from "@playwright/test";
import {
  COMPLETED_TITLE,
  STATUS_TITLE,
  STOPPED_TITLE,
  createInvite,
  questionCounter,
  signInViaApi,
  skipToCompletion,
  startInterview,
} from "./helpers";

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
  await page.getByRole("button", { name: "Yes, stop" }).click();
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

test("lets the patient go back and change an answer", async ({ page }) => {
  const patientName = `E2E Back ${Date.now()}`;

  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  await startInterview(page, invitePath);
  // Nothing to go back to on the first question.
  await expect(page.getByRole("button", { name: "Go back" })).toHaveCount(0);

  await page.getByLabel("Type instead").fill("Three days of headache");
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(questionCounter(page)).toHaveText(/^Question 2 of \d+$/);

  await page.getByRole("button", { name: "Go back" }).click();
  await expect(questionCounter(page)).toHaveText(/^Question 1 of \d+$/);
  await expect(page.getByRole("button", { name: "Go back" })).toHaveCount(0);

  await page.getByLabel("Type instead").fill("A sore throat since Monday");
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(questionCounter(page)).toHaveText(/^Question 2 of \d+$/);
});

test("keeps the interview screens free of the theme toggle", async ({ page }) => {
  await page.goto("/i");
  await expect(page.getByRole("button", { name: /theme/ })).toHaveCount(0);

  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, `E2E Theme ${Date.now()}`);
  await startInterview(page, invitePath);
  await expect(page.getByRole("button", { name: /theme/ })).toHaveCount(0);
});

test("never opens the intro by itself, but lets the patient read it on request", async ({
  page,
}) => {
  const patientName = `E2E Intro ${Date.now()}`;
  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  await page.goto(invitePath);
  await expect(page.getByRole("heading", { name: "Before we start" })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "How this works" }).click();
  const intro = page.getByRole("dialog");
  await expect(intro.getByText("Answer in your own words")).toBeVisible();
  await intro.getByRole("button", { name: "Next" }).click();
  await expect(intro.getByText("Only your doctor sees this")).toBeVisible();
  await intro.getByRole("button", { name: "Next" }).click();
  await expect(intro.getByText("You are in control")).toBeVisible();
  await intro.getByRole("button", { name: "Got it" }).click();
  await expect(intro).toBeHidden();
  await expect(page.getByRole("button", { name: "How this works" })).toBeVisible();
});
