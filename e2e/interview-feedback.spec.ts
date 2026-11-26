import { expect, test } from "@playwright/test";
import { createInvite, questionCounter, signInViaApi, startInterview } from "./helpers";

const TURN_URL = "**/api/interview/*/turn";

test("shows the sent answer and a waiting line before the server replies", async ({
  page,
}) => {
  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, `E2E Feedback ${Date.now()}`);
  await startInterview(page, invitePath);

  // Hold the turn response so the in-flight state can be observed.
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(TURN_URL, async (route) => {
    await gate;
    await route.continue();
  });

  const answer = "Three days of headache";
  await page.getByLabel("Type instead").fill(answer);
  await page.getByRole("button", { name: "Send answer" }).click();

  const status = page
    .getByRole("status")
    .filter({ hasText: "Getting your next question" });
  await expect(status).toBeVisible();
  await expect(status.getByText(answer)).toBeVisible();
  // The box is cleared at once, and the old question is still on screen.
  await expect(page.getByPlaceholder("Type your answer here")).toHaveValue("");
  await expect(questionCounter(page)).toHaveText(/^Question 1 of \d+$/);

  release();
  await expect(questionCounter(page)).toHaveText(/^Question 2 of \d+$/);
  await expect(status).toBeHidden();
});

test("puts the typed answer back when the turn fails", async ({ page }) => {
  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, `E2E Rollback ${Date.now()}`);
  await startInterview(page, invitePath);

  await page.route(TURN_URL, (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "boom" }),
    }),
  );

  const answer = "Three days of headache";
  await page.getByLabel("Type instead").fill(answer);
  await page.getByRole("button", { name: "Send answer" }).click();

  await expect(page.getByText("Something went wrong. Please try again.")).toBeVisible();
  await expect(page.getByPlaceholder("Type your answer here")).toHaveValue(answer);
  await expect(
    page.getByRole("status").filter({ hasText: "Getting your next question" }),
  ).toBeHidden();
  await expect(questionCounter(page)).toHaveText(/^Question 1 of \d+$/);
});
