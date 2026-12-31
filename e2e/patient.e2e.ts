import { ORIGIN } from "./env";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, rateLimit, symptomSubmission, userAccount } from "@/db/schema";
import { errorText, translator } from "@/i18n/app";
import { contactIndex } from "@/lib/crypto";
import { cancelAppointment } from "@/lib/server/appointments";
import { finishConsultation } from "@/lib/server/consultation";
import { payForVisit } from "@/lib/server/payment";
import { appointmentReport, reviewReport } from "@/lib/server/review";
import { EMERGENCY_COPY, SPECIALTY_QUESTIONS } from "@/packages/clinical-protocol";
import {
  aDoctor,
  approveButton,
  aVisit,
  book,
  chooseTime,
  finishQuestions,
  openRecords,
  openSummary,
  PASSWORD,
  register,
  registerAndVerify,
  signIn,
  t,
} from "./fixtures";

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

const SYMPTOMS =
  "Headache for three days, worse in the evening, no fever. I take no regular medicine.";

/** A warning ends the questions, so a report with these words is ready at once. */
const WARNED = "I have severe chest pain since this morning.";

/** Rewrites the main complaint of a summary that was sent. The change is not sent yet. */
async function changeFirstLine(page: Page, text: string) {
  await page
    .getByRole("button", { name: `${t("change")}: ` })
    .first()
    .click();
  await page.locator(".line-edit").getByRole("textbox").fill(text);
  await page.getByRole("button", { name: t("changeDone"), exact: true }).click();
  await expect(page.locator("mark").first()).toHaveText(text);
}

async function describe(page: Page, words: string) {
  await page.getByRole("textbox", { name: t("ownWords") }).fill(words);
  await page.getByRole("button", { name: t("continue") }).click();
}

test("a patient goes from a new account to a finished visit", async ({ page }) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);

  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await page.getByRole("textbox", { name: t("ownWords") }).fill(SYMPTOMS);
  await page.getByRole("button", { name: t("continue") }).click();

  // Approving the summary opens the payment page. The doctor gets the answers once paid.
  await (await finishQuestions(page, doctor.name)).click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}\\?sent=1$`));
  await expect(page.getByRole("heading", { name: t("payTitle") })).toBeVisible();
  await expect(page.getByText("PKR 2,000")).toBeVisible();
  await expect(page.getByText(t("payTestMode"))).toBeVisible();
  await expect(appointmentReport(doctor.id, id)).rejects.toMatchObject({
    code: "payment_required",
  });
  await page.getByRole("button", { name: t("payNow") }).click();
  // The button is gone, so the focus goes on to the news, which is then read out.
  await expect(page.getByRole("heading", { name: t("processDone") })).toBeFocused();
  await expect(page.getByText(t("paidDone"))).toBeVisible();
  await expect(page.getByRole("heading", { name: t("waitForVisit") })).toBeVisible();
  // Opened again, it is still done: nobody is asked to pay twice.
  await page.reload();
  await expect(page.getByRole("heading", { name: t("processDone") })).toBeVisible();
  await expect(page.getByRole("button", { name: t("payNow") })).toHaveCount(0);
  const sentFirst = await appointmentReport(doctor.id, id);
  expect(JSON.stringify(sentFirst.content)).toContain("Headache for three days");

  // The draft is closed: going back must not open it again.
  await page.goto("/intake");
  await expect(page.locator(".summary")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: t("ownWords") })).toHaveValue("");

  // It was wrong after all: change it, from the appointment.
  await page.goto("/appointments");
  await expect(page.getByText(t("answersSent"))).toBeVisible();
  await page.getByRole("link", { name: t("viewOrChange") }).click();
  await openSummary(page);
  await changeFirstLine(page, "Headache for five days");
  await page.getByRole("button", { name: t("sendChanges") }).click();
  await expect(page.getByText(t("changesSent"))).toBeVisible();

  const report = await appointmentReport(doctor.id, id);
  expect(JSON.stringify(report.content)).toContain("Headache for five days");
  await reviewReport(
    doctor.id,
    id,
    { duration: "about a week" },
    { duration: "PRIVATE-REASON" },
    report.version,
  );

  // The call opens ten minutes before the booked time, so bring the time to now.
  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, id));
  await page.goto(`/appointments/${id}/call`);
  await page.getByRole("button", { name: t("joinCall") }).click();
  await page.getByRole("button", { name: t("leaveCall") }).click();
  await expect(page).not.toHaveURL(/\/call$/);

  await finishConsultation(doctor.id, id, {
    notes: "Rest and drink water.",
    prescription: [
      { medicine: "Sample tablet", dose: "1", frequency: "daily", duration: "2 days" },
    ],
  });
  await openRecords(page);
  await expect(page.getByText("Rest and drink water.")).toBeVisible();
  await expect(page.getByText("Sample tablet")).toBeVisible();

  // Nothing of the report is in the page. With the password, read all that is sent.
  const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
  const address = `/report/${visit!.submissionId}`;
  const locked = await (await page.request.get(address)).text();
  expect(locked).toContain(t("reportPassword"));
  expect(locked).not.toContain("about a week");
  const sent = await page.request.post(`/api/reports/${visit!.submissionId}/open`, {
    data: { password: PASSWORD },
  });
  expect(await sent.text()).toContain("about a week");
  expect(await sent.text()).not.toContain("PRIVATE-REASON");
});

test("a voice mistake is recorded again or cleared, not added to", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  const box = page.getByRole("textbox", { name: t("ownWords") });
  const record = async (button: string) => {
    await page.getByRole("button", { name: button, exact: true }).click();
    // A clip needs some sound in it before it is stopped.
    await page.waitForTimeout(600);
    const heard = page.waitForResponse((r) => r.url().endsWith("/transcribe"));
    await page.getByRole("button", { name: t("stopRecording") }).click();
    await heard;
    await expect(page.getByText(t("checkTranscript"))).toBeVisible();
  };

  await record(t("dictate"));
  await expect(box).toHaveValue("mock transcript");
  await record(t("recordAgain"));
  await expect(box).toHaveValue("mock transcript");
  await record(t("dictate"));
  await expect(box).toHaveValue("mock transcript mock transcript");
  await page.getByRole("button", { name: t("clearText"), exact: true }).click();
  await expect(box).toHaveValue("");
});

test("a patient answers their doctor's questions, fixes them and removes the draft", async ({
  page,
}) => {
  const patientId = await registerAndVerify(page);
  const drafts = () =>
    db.$count(symptomSubmission, eq(symptomSubmission.patientId, patientId));
  await page.goto("/intake");
  await page.getByLabel(t("doctorType")).selectOption("Gynecologist");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, SYMPTOMS);

  const [{ questions }] = SPECIALTY_QUESTIONS.filter(
    (set) => set.specialty === "Gynecologist",
  ) as [(typeof SPECIALTY_QUESTIONS)[number]];
  const asked: string[] = [];
  const answer = page.locator("#follow-up-answer");
  const words = page.getByRole("textbox", { name: t("ownWords") });
  const summary = page.locator(".summary");
  const approve = approveButton(page);
  await expect(answer).toBeVisible();
  while (!(await approve.isVisible())) {
    // One window at a time: neither the first words nor the summary beside a question.
    await expect(words).toHaveCount(0);
    await expect(summary).toHaveCount(0);
    asked.push(await page.locator('label[for="follow-up-answer"]').innerText());
    await answer.fill(`Reply number ${asked.length}`);
    const saved = page.waitForResponse((r) => /\/api\/intake\//.test(r.url()));
    await page.getByRole("button", { name: t("send"), exact: true }).click();
    await saved;
    await expect(page.getByRole("button", { name: t("working") })).toHaveCount(0);
  }
  expect(asked).toEqual(questions.map(({ text }) => text.en));
  await expect(answer).toHaveCount(0);
  await expect(page.locator(".complaint mark")).toContainText("Headache");

  // One answer was wrong: it is asked again and the others stay.
  const wrong = questions[1]!.text.en;
  await page.getByRole("button", { name: `${t("change")}: ${wrong}` }).click();
  await expect(page.locator('label[for="follow-up-answer"]')).toHaveText(wrong);
  await answer.fill("Every four weeks");
  await page.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(approve).toBeVisible();
  await expect(summary).toContainText("Every four weeks");
  await expect(page.locator("body")).not.toContainText("Reply number 2");
  await expect(page.locator("body")).toContainText("Reply number 5");

  // The first words were wrong: they are rewritten in the box, and no copy is left.
  await page.getByRole("button", { name: t("editWords") }).click();
  await expect(words).toHaveValue(SYMPTOMS);
  await describe(page, "Back pain for two weeks");
  await finishQuestions(page);
  await expect(page.locator(".complaint mark")).toContainText("Back pain");
  await expect(page.locator("body")).not.toContainText("Headache");
  expect(await drafts()).toBe(1);

  await page.getByRole("button", { name: t("removeDraft") }).click();
  await page
    .getByRole("dialog", { name: t("removeDraftAsk") })
    .getByRole("button", { name: t("removeDraft") })
    .click();
  await expect(page.getByRole("textbox", { name: t("ownWords") })).toHaveValue("");
  expect(await drafts()).toBe(0);
});

test("questions are read aloud, but never into a recording", async ({ page }) => {
  // The page plays from an element of its own, so note what each one does.
  await page.addInitScript(() => {
    const { play } = HTMLMediaElement.prototype;
    const seen = { questions: 0, last: null as HTMLMediaElement | null };
    Object.assign(window, { seen });
    // Only Safari has it. It is how a page tells an iPhone what it uses sound for.
    Object.defineProperty(navigator, "audioSession", { value: { type: "auto" } });
    HTMLMediaElement.prototype.play = function () {
      seen.last = this;
      if (this.src.startsWith("blob:")) seen.questions += 1;
      return play.call(this);
    };
  });
  type Seen = { seen: { questions: number; last: HTMLMediaElement | null } };
  const heard = () => page.evaluate(() => (window as never as Seen).seen.questions);
  const speaking = () =>
    page.evaluate(() => {
      const { last } = (window as never as Seen).seen;
      return Boolean(last && !last.paused && !last.error && last.src.startsWith("blob:"));
    });
  const soundFor = () =>
    page.evaluate(
      () => (navigator as never as { audioSession: { type: string } }).audioSession.type,
    );
  const clips: URL[] = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (!url.pathname.endsWith("/intake/speech")) return;
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("audio/mpeg");
    clips.push(url);
  });

  await registerAndVerify(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/intake");
  const listen = page.getByRole("button", { name: t("listen"), exact: true });
  const aloud = page.getByRole("checkbox", { name: t("readQuestionsAloud") });
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await listen.click();
  await expect.poll(speaking).toBe(true);
  expect(clips[0]!.search).toBe("?locale=en");

  // The microphone silences it, and nothing can start it again meanwhile.
  await page.getByRole("button", { name: t("dictate"), exact: true }).click();
  await expect(page.getByRole("button", { name: t("stopRecording") })).toBeVisible();
  expect(await speaking()).toBe(false);
  await expect(listen).toBeDisabled();
  await expect(aloud).toBeDisabled();
  await page.getByRole("button", { name: t("cancelRecording") }).click();

  // A new question is read by itself, and the next one after it.
  const started = page.waitForResponse((r) => r.url().endsWith("/api/intake"));
  await describe(page, "Back pain");
  let draftOnScreen = await (await started).json();
  const answer = page.locator("#follow-up-answer");
  await expect(answer).toBeVisible();
  await expect.poll(heard).toBe(2);
  // On a phone the bar at the bottom must not lie over the button that is needed next.
  const send = page.getByRole("button", { name: t("send"), exact: true });
  const reachable = () =>
    send.evaluate((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2) === button;
    });
  await expect.poll(reachable).toBe(true);
  // The answer is spoken: its end does not start the question again.
  await page.getByRole("button", { name: t("dictate"), exact: true }).click();
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: t("stopRecording") }).click();
  await expect(answer).toHaveValue("mock transcript");
  await page.waitForTimeout(300);
  expect(await heard()).toBe(2);
  expect(await soundFor()).toBe("play-and-record");
  await answer.fill("Two weeks");
  await send.click();
  await expect.poll(heard).toBe(3);
  const questions = clips.map((url) => url.searchParams.get("question"));
  expect(new Set(questions).size).toBe(3);

  // Turned off, it stays off for the next question and the next visit.
  await expect.poll(speaking).toBe(true);
  await aloud.uncheck();
  await expect.poll(speaking).toBe(false);
  const skipped = page.waitForResponse(/\/api\/intake\/[^/]+$/);
  await page.getByRole("button", { name: t("skip"), exact: true }).click();
  draftOnScreen = await (await skipped).json();
  await expect(page.getByRole("button", { name: t("working") })).toHaveCount(0);
  await page.reload();
  await expect(aloud).not.toBeChecked();
  expect(clips).toHaveLength(3);
  await aloud.check();
  await expect.poll(speaking).toBe(true);
  expect(clips).toHaveLength(4);

  // Asked once more, it is read once more, although it is the same question.
  const before = await heard();
  await page.route("**/api/intake/*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await route.fulfill({ json: { ...draftOnScreen, askedAgain: true } });
  });
  await answer.fill("It hurts when I sleep");
  await send.click();
  await expect(page.getByText(t("askedAgain"))).toBeVisible();
  await expect.poll(heard).toBe(before + 1);

  // Another page may use sound for something else, such as the video call.
  expect(await soundFor()).toBe("playback");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("link", { name: t("navAppointments"), exact: true }).click();
  await expect(page).toHaveURL(/\/appointments$/);
  expect(await soundFor()).toBe("auto");
});

test("Listen is round, large and red like the microphone, which changes while it records", async ({
  page,
}) => {
  await registerAndVerify(page);
  const listen = page.getByRole("button", { name: t("listen"), exact: true });
  /** The round part of a button: the button itself, or the circle in it. */
  const look = (name: "listen" | "dictate" | "stopRecording") =>
    page.getByRole("button", { name: t(name), exact: true }).evaluate((button) => {
      const round = button.querySelector(".voice-btn") ?? button;
      const { width, height } = round.getBoundingClientRect();
      const { backgroundColor, borderRadius } = getComputedStyle(round);
      return { width, height, backgroundColor, borderRadius };
    });
  const isRed = (color: string) => {
    const [red, green, blue] = color.match(/\d+/g)!.map(Number);
    return red! > 2 * green! && red! > 2 * blue!;
  };
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  for (const [width, size, theme] of [
    [390, 64, "light"],
    [1280, 76, "light"],
    [1280, 76, "dark"],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    if (theme === "dark") {
      await page.getByRole("button", { name: t("darkMode") }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    }
    // The colour fades back after a recording.
    await expect
      .poll(async () => (await look("dictate")).backgroundColor)
      .toBe((await look("listen")).backgroundColor);
    const microphone = await look("dictate");
    expect(await look("listen")).toEqual(microphone);
    expect(microphone).toMatchObject({ width: size, height: size, borderRadius: "50%" });
    expect(isRed(microphone.backgroundColor)).toBe(true);
    // A red circle alone does not say what it does.
    await expect(listen).toHaveText(t("listen"));

    await page.getByRole("button", { name: t("dictate"), exact: true }).click();
    await expect(page.getByRole("button", { name: t("stopRecording") })).toBeVisible();
    const recording = async () => (await look("stopRecording")).backgroundColor;
    await expect.poll(recording).not.toBe(microphone.backgroundColor);
    await page.getByRole("button", { name: t("cancelRecording") }).click();
  }
});

test("Listen stands on the right, straight above the microphone, in every language", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  for (const [locale, language, direction] of [
    ["en", "English", "ltr"],
    ["roman_ur", "Roman Urdu", "ltr"],
    ["ur", "اردو", "rtl"],
    ["ps", "پښتو", "rtl"],
  ] as const) {
    const say = translator(locale);
    await page.setViewportSize({ width: 1280, height: 844 });
    await page.getByRole("button", { name: language, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", direction);
    const listen = page.getByRole("button", { name: say("listen"), exact: true });
    const microphone = page.getByRole("button", { name: say("dictate"), exact: true });
    const setting = page.getByRole("checkbox", { name: say("readQuestionsAloud") });
    // Other phones draw wider letters than this computer: once as they are, once wider.
    for (const [width, spacing] of [320, 360, 390, 1280].flatMap((width) => [
      [width, "normal"] as const,
      [width, "0.06em"] as const,
    ])) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate((value) => {
        for (const part of document.querySelectorAll<HTMLElement>(".read-aloud *"))
          part.style.letterSpacing = value;
      }, spacing);
      const above = (await listen.locator(".voice-btn").boundingBox())!;
      const below = (await microphone.boundingBox())!;
      const beside = (await setting.boundingBox())!;
      const where = `${locale} at ${width}, letters ${spacing}`;
      expect(above.x, where).toBeCloseTo(below.x, 0);
      expect(above.y + above.height, where).toBeLessThanOrEqual(below.y);
      if (width > 350) expect(beside.x + beside.width, where).toBeLessThan(above.x);
      else expect(beside.y + beside.height, where).toBeLessThanOrEqual(above.y);
      // Nothing is pushed out of the page.
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        where,
      ).toBeLessThanOrEqual(width);
    }
  }
});

/**
 * An intake whose question another tab has just answered. The page has noticed and
 * reads the draft again, which takes until `arrive` is called.
 */
async function aPageLeftBehind(page: Page) {
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { tracks, permission: Promise.resolve() });
    const devices = navigator.mediaDevices;
    const open = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (wanted) => {
      await (window as never as { permission: Promise<void> }).permission;
      const stream = await open(wanted);
      tracks.push(...stream.getTracks());
      return stream;
    };
  });
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, "Back pain");
  const question = page.locator('label[for="follow-up-answer"]');
  await expect(question).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/intake");
  const answerInOtherTab = async (text: string) => {
    const before = await question.innerText();
    await other.locator("#follow-up-answer").fill(text);
    await other.getByRole("button", { name: t("send"), exact: true }).click();
    await expect(other.locator('label[for="follow-up-answer"]')).not.toHaveText(before);
    return before;
  };
  const outOfDate = page
    .getByRole("alert")
    .filter({ hasText: errorText("en", "stale_question") });

  const first = await answerInOtherTab("Two weeks");
  let release = () => {};
  const slowly = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/intake\?_rsc=/, async (route) => {
    await slowly;
    await route.continue();
  });
  const answer = page.locator("#follow-up-answer");
  await answer.fill("Three weeks");
  await page.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(outOfDate).toBeVisible();
  return {
    question,
    answer,
    answerInOtherTab,
    outOfDate,
    speak: page.getByRole("button", { name: t("dictate"), exact: true }),
    stop: page.getByRole("button", { name: t("stopRecording") }),
    microphones: () =>
      page.evaluate(() =>
        (window as never as { tracks: MediaStreamTrack[] }).tracks.map(
          (track) => track.readyState,
        ),
      ),
    arrive: async () => {
      release();
      await expect(question).not.toHaveText(first);
    },
  };
}

test("a page that is out of date lets go of the microphone, and Listen catches up", async ({
  page,
}) => {
  const left = await aPageLeftBehind(page);
  await left.speak.click();
  await expect(left.stop).toBeVisible();
  expect(await left.microphones()).toEqual(["live"]);
  await left.arrive();
  await expect.poll(left.microphones).toEqual(["ended"]);
  await expect(left.answer).toHaveValue("");

  const second = await left.answerInOtherTab("Still two weeks");
  await page.getByRole("button", { name: t("listen"), exact: true }).click();
  await expect(left.outOfDate).toBeVisible();
  await expect(left.question).not.toHaveText(second);
});

test("words still being written out do not land under the next question", async ({
  page,
}) => {
  const left = await aPageLeftBehind(page);
  let written = () => {};
  const slowly = new Promise<void>((resolve) => (written = resolve));
  await page.route(
    "**/api/intake/transcribe",
    async (route) => {
      await slowly;
      await route.continue();
    },
    { times: 1 },
  );
  await left.speak.click();
  await page.waitForTimeout(500);
  await left.stop.click();
  await left.arrive();
  await left.speak.click();
  await expect(left.stop).toBeVisible();
  const late = page.waitForResponse("**/api/intake/transcribe");
  written();
  await late;
  await page.waitForTimeout(300);
  await expect(left.answer).toHaveValue("");
  // It still records for this question, and says so.
  await expect(left.stop).toBeVisible();
  expect(await left.microphones()).toEqual(["ended", "live"]);
  await left.stop.click();
  await expect(left.answer).toHaveValue("mock transcript");
});

test("a microphone allowed too late does not record beside the next one", async ({
  page,
}) => {
  const left = await aPageLeftBehind(page);
  await page.evaluate(() => {
    const permission = new Promise<void>((allow) => Object.assign(window, { allow }));
    Object.assign(window, { permission });
  });
  await left.speak.click();
  await left.arrive();
  await left.speak.click();
  await page.evaluate(() => (window as never as { allow: () => void }).allow());
  await expect(left.stop).toBeVisible();
  await expect
    .poll(async () => (await left.microphones()).sort())
    .toEqual(["ended", "live"]);
  await page.waitForTimeout(300);
  await left.stop.click();
  await expect(left.answer).toHaveValue("mock transcript");
  expect(await left.microphones()).toEqual(["ended", "ended"]);
});

test("a second tab does not answer a question twice", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, "Back pain");
  const question = page.locator('label[for="follow-up-answer"]');
  await expect(question).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/intake");
  const first = await question.innerText();
  await other.locator("#follow-up-answer").fill("Two weeks");
  await other.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(other.locator('label[for="follow-up-answer"]')).not.toHaveText(first);

  await page.locator("#follow-up-answer").fill("Three weeks");
  await page.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: errorText("en", "stale_question") }),
  ).toBeVisible();
  await expect(question).not.toHaveText(first);
  await finishQuestions(page);
  await expect(page.locator(".summary")).toContainText("Two weeks");
  await expect(page.locator(".summary")).not.toContainText("Three weeks");
});

test("a tab lets go of a draft that was removed in another one", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, "Back pain");
  await expect(page.locator("#follow-up-answer")).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/intake");
  await other.getByRole("button", { name: t("removeDraft") }).click();
  await other
    .getByRole("dialog", { name: t("removeDraftAsk") })
    .getByRole("button", { name: t("removeDraft") })
    .click();
  await expect(other.getByRole("textbox", { name: t("ownWords") })).toHaveValue("");

  await page.locator("#follow-up-answer").fill("Three weeks");
  await page.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(page.getByRole("textbox", { name: t("ownWords") })).toHaveValue("");
  await expect(page.locator("#follow-up-answer")).toHaveCount(0);
});

test("emergency words show the warning and numbers to call", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await page
    .getByRole("textbox", { name: t("ownWords") })
    .fill("I have severe chest pain since this morning.");
  await page.getByRole("button", { name: t("continue") }).click();

  const warning = page.getByRole("alert").filter({ hasText: EMERGENCY_COPY.en.title });
  await expect(warning).toBeVisible();
  await expect(warning.locator('a[href^="tel:"]').first()).toBeVisible();

  // No questions follow a warning, so rewriting the words must not promise any.
  await page.getByRole("button", { name: t("editWords") }).click();
  await expect(page.getByText(t("editWordsWarned"))).toBeVisible();
  await expect(page.getByText(t("editWordsWarning"))).toHaveCount(0);
});

test("each window opens where it is used on a phone, with the focus on its heading", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/intake");
  const atTop = async (heading: string) => {
    await expect(page.getByRole("heading", { name: heading })).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  };
  const count = (n: number) =>
    t("questionCount").replace("{n}", `${n}`).replace("{total}", "5");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, "Back pain");
  // Every question is in sight with its buttons, the first one too, where the bar at the
  // bottom would lie over them if the page stayed at its top.
  const skip = page.getByRole("button", { name: t("skip"), exact: true });
  const reachable = (button: Element) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2) === button;
  };
  const inSight = async (n: number) => {
    const heading = page.getByRole("heading", { name: count(n) });
    await expect(heading).toBeFocused();
    await expect.poll(() => skip.evaluate(reachable)).toBe(true);
    await expect(heading).toBeInViewport({ ratio: 1 });
  };
  await inSight(1);
  await skip.click();
  await inSight(2);
  const approve = await finishQuestions(page);
  await atTop(t("reviewDetails"));

  // A refusal is said where the button is, however long the summary is.
  await page.route("**/api/reports/*", (route) =>
    route.fulfill({ status: 500, json: { error: "server_error" } }),
  );
  await approve.click();
  await expect(
    page.getByRole("alert").filter({ hasText: errorText("en", "server_error") }),
  ).toBeInViewport();
  await expect(approve).toBeEnabled();
  await page.reload();
  await expect(approve).toBeVisible();
});

test("answers begun from the menu still reach the doctor of the coming visit", async ({
  page,
}) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);
  await page.goto("/intake");
  await expect(page.locator(".for-visit")).toContainText(doctor.name);

  // About something else: no doctor gets it, and Back does not offer it again.
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, "Back pain");
  await finishQuestions(page, doctor.name);
  await page.reload();
  await page.getByRole("link", { name: t("somethingElse") }).click();
  await expect(page.locator(".for-visit")).toHaveCount(0);
  await approveButton(page).click();
  await expect(page.getByText(t("submitted"), { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByText(doctor.name).first()).toBeVisible();
  await expect(page.locator(".summary")).toHaveCount(0);

  await describe(page, SYMPTOMS);
  await (await finishQuestions(page, doctor.name)).click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}\\?sent=1$`));
  const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
  expect(visit!.submissionId).not.toBeNull();
});

test("a payment page left open shows what has happened to the visit since", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const pay = page.getByRole("button", { name: t("payNow") });
  const unpaid = await aVisit(doctor.id, WARNED, { paid: false });
  await signIn(page, unpaid.email);
  await expect(page).not.toHaveURL(/\/signin/);

  // Paid in another tab.
  await page.goto(`/appointments/${unpaid.id}`);
  await expect(pay).toBeVisible();
  await payForVisit(unpaid.patientId, unpaid.id);
  await pay.click();
  await expect(page.getByRole("heading", { name: t("processDone") })).toBeVisible();
  await expect(pay).toHaveCount(0);

  // Cancelled meanwhile.
  await db.update(appointment).set({ paidAt: null }).where(eq(appointment.id, unpaid.id));
  await page.reload();
  await expect(pay).toBeVisible();
  await cancelAppointment({ id: unpaid.patientId, role: "patient" }, unpaid.id);
  await pay.click();
  await expect(page.getByText(t("statusCancelled"), { exact: true })).toBeVisible();
  await expect(pay).toHaveCount(0);

  // Its time went by.
  const late = await aVisit(doctor.id, WARNED, { paid: false });
  await page.context().clearCookies();
  await signIn(page, late.email);
  await expect(page).not.toHaveURL(/\/signin/);
  await page.goto(`/appointments/${late.id}`);
  await expect(pay).toBeVisible();
  await db
    .update(appointment)
    .set({ startsAt: new Date(Date.now() - 21 * 60_000) })
    .where(eq(appointment.id, late.id));
  await pay.click();
  await expect(page.getByText(errorText("en", "call_over"))).toBeVisible();
  await expect(pay).toHaveCount(0);
  await expect(page.getByRole("heading", { name: t("processDone") })).toHaveCount(0);
});

test("a time that was booked and not paid goes to the next patient who books it", async ({
  page,
  browser,
}) => {
  const doctor = await aDoctor();
  const unpaid = await aVisit(doctor.id, WARNED, { paid: false });
  const visit = async (id: string) =>
    (await db.select().from(appointment).where(eq(appointment.id, id)))[0]!;
  const kept = t("payBy").split("{time}")[0]!;
  await signIn(page, unpaid.email);
  await expect(page).not.toHaveURL(/\/signin/);
  await page.goto(`/appointments/${unpaid.id}`);
  await expect(page.getByText(kept)).toBeVisible();

  // The fifteen minutes are over: the page says so, and still takes the payment.
  await db
    .update(appointment)
    .set({ createdAt: new Date(Date.now() - 16 * 60_000) })
    .where(eq(appointment.id, unpaid.id));
  await page.reload();
  await expect(page.getByText(t("payLate"))).toBeVisible();
  const pay = page.getByRole("button", { name: t("payNow") });
  await expect(pay).toBeVisible();

  const second = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  await registerAndVerify(second);
  const taken = await book(second, doctor.name);
  expect((await visit(taken)).startsAt).toEqual((await visit(unpaid.id)).startsAt);
  expect((await visit(unpaid.id)).status).toBe("cancelled");
  // The one who has it now is told at once how long it is kept, and can pay first.
  await expect(second.getByText(kept)).toBeVisible();
  await second.getByRole("link", { name: t("payNow") }).click();
  await second.getByRole("button", { name: t("payNow") }).click();
  await expect.poll(async () => (await visit(taken)).paidAt).not.toBeNull();
  await second.context().close();

  // The first patient's page was open all the time.
  await pay.click();
  await expect(page.getByText(t("statusCancelled"), { exact: true })).toBeVisible();
  expect((await visit(unpaid.id)).paidAt).toBeNull();
  await page.goto("/appointments");
  await page.getByRole("button", { name: new RegExp(`^${t("notifications")}`) }).click();
  await page.getByRole("link", { name: t("notice_appointment_lapsed") }).click();
  await expect(page).toHaveURL(/\/doctors$/);
});

test("a saved summary asks for the password each time it opens", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WARNED, { paid: false });
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/\/signin/);
  const [{ submissionId }] = (await db
    .select()
    .from(appointment)
    .where(eq(appointment.id, visit.id))) as [typeof appointment.$inferSelect];
  const locked = async () => {
    await expect(page.getByLabel(t("password"))).toBeVisible();
    await expect(page.locator("main")).not.toContainText("chest pain");
  };

  await page.goto(`/report/${submissionId}`);
  await locked();
  await page.getByLabel(t("password")).fill("not-the-password");
  await page.getByRole("button", { name: t("reportOpen") }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    errorText("en", "wrong_password"),
  );
  await expect(page.getByLabel(t("password"))).toBeFocused();
  await locked();
  await openSummary(page);
  await expect(page.locator("main")).toContainText("chest pain");

  await page.reload();
  await locked();
  await openSummary(page);
  await page
    .getByRole("link", { name: t("navAppointments") })
    .last()
    .click();
  await expect(page).toHaveURL(/\/appointments$/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/report/${submissionId}$`));
  await locked();
});

test("an open summary shows a new warning at once, and stays open in another language", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(
    doctor.id,
    "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.",
  );
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/\/signin/);
  await page.goto("/appointments");
  await page.getByRole("link", { name: t("viewOrChange") }).click();
  await openSummary(page);
  await changeFirstLine(page, WARNED);

  // The warning came with the save. It does not wait for the summary to be read again.
  let readAgain = 0;
  await page.route("**/api/reports/*/open", (route) => {
    readAgain += 1;
    return route.fulfill({ status: 500, json: { error: "server_error" } });
  });
  await page.getByRole("button", { name: t("sendChanges") }).click();
  const warning = page
    .getByRole("alert")
    .filter({ hasText: EMERGENCY_COPY.en.instruction });
  await expect(warning).toBeInViewport();
  await expect.poll(() => readAgain).toBe(1);
  await expect(page.getByText(errorText("en", "server_error"))).toBeVisible();
  await expect(page.locator(".summary")).toBeVisible();
  // The saved line is not offered as a change that still has to be sent.
  await expect(page.locator("mark").first()).toHaveText(WARNED);
  await expect(page.getByText(t("changedNotSent"))).toHaveCount(0);

  await page.unroute("**/api/reports/*/open");
  await page.getByRole("button", { name: t("language") }).click();
  await page.getByRole("button", { name: "Roman Urdu", exact: true }).click();
  const inUrdu = translator("roman_ur");
  await expect(page.getByRole("heading", { name: inUrdu("summaryTitle") })).toBeVisible();
  await expect(page.locator("mark").first()).toHaveText(WARNED);
  await expect(page.getByText(inUrdu("answersSent"))).toBeVisible();
  await expect(page.locator("main").getByLabel(inUrdu("password"))).toHaveCount(0);
});

test("a new warning does not wait until the visit has the summary", async ({ page }) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, SYMPTOMS);
  await (await finishQuestions(page)).click();
  await expect(page).toHaveURL(/\/report\//);
  const report = new URL(page.url()).pathname;
  const id = await book(page, doctor.name);
  await page.goto(`${report}?appointment=${id}`);
  await openSummary(page);
  await changeFirstLine(page, WARNED);

  let answerVisit = () => {};
  const held = new Promise<void>((resolve) => (answerVisit = resolve));
  await page.route("**/attach", async (route) => {
    await held;
    await route.continue();
  });
  await page
    .getByRole("button", { name: t("sendTo").replace("{doctor}", doctor.name) })
    .click();
  const warning = page
    .getByRole("alert")
    .filter({ hasText: EMERGENCY_COPY.en.instruction });
  await expect(warning).toBeInViewport();
  answerVisit();
  // The doctor gets it once the visit is paid.
  await expect(page.locator("main").getByText(t("answersSaved"))).toBeVisible();
  await expect(warning).toBeVisible();
});

test("a summary whose saving got no answer is sent on the second try, with its new warning", async ({
  page,
}) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, SYMPTOMS);
  const approve = await finishQuestions(page, doctor.name);
  // The server saves it, but the answer never arrives.
  await page.route("**/api/reports/*", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await approve.click();
  await expect(page.getByText(errorText("en", "server_error"))).toBeVisible();
  await page.unroute("**/api/reports/*");

  // The last check can find a danger sign that nothing before it saw.
  await page.route("**/api/reports/*", async (route) => {
    const response = await route.fetch();
    const saved = await response.json();
    saved.content.redFlag = { ruleId: "found-last", severity: "emergency" };
    await route.fulfill({ response, json: saved });
  });
  let answerVisit = () => {};
  const held = new Promise<void>((resolve) => (answerVisit = resolve));
  await page.route("**/attach", async (route) => {
    await held;
    await route.continue();
  });
  await approve.click();
  // It is on the screen before the visit has the summary, and it stays there until the
  // patient goes on: the next page could be slow, or ask for the password.
  const warning = page
    .getByRole("alert")
    .filter({ hasText: EMERGENCY_COPY.en.instruction });
  await expect(warning).toBeInViewport();
  answerVisit();
  const goOn = page.getByRole("button", { name: t("reportOpen") });
  await expect(goOn).toBeEnabled();
  await expect(approve).toHaveCount(0);
  await expect(page.getByText(t("checkLead"))).toHaveCount(0);
  await expect(page).toHaveURL(/\/intake/);
  // The visit has the summary now, and still the warning can be read in another language.
  await page.getByRole("button", { name: t("language") }).click();
  await page.getByRole("button", { name: "Roman Urdu", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: EMERGENCY_COPY.roman_ur.instruction }),
  ).toBeVisible();
  await page.getByRole("button", { name: translator("roman_ur")("reportOpen") }).click();
  // It opens without the password, and the visit has the summary.
  await expect(page).toHaveURL(/\/report\/[^/?]+$/);
  await expect(page.locator(".summary")).toBeVisible();
  await expect(page.locator("main").getByText(doctor.name).first()).toBeVisible();
  const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
  expect(visit!.submissionId).not.toBeNull();
});

test("answers saved before a booking are sent with their warning on the screen", async ({
  page,
}) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, WARNED);
  await approveButton(page).click();
  await expect(page).toHaveURL(/\/report\//);

  const id = await book(page, doctor.name);
  const main = page.locator("main");
  const warning = page
    .getByRole("alert")
    .filter({ hasText: EMERGENCY_COPY.en.instruction });
  await expect(warning).toBeInViewport();
  await expect(main).not.toContainText("chest pain");
  expect(await page.content()).not.toContain("chest pain");
  await main.getByRole("link", { name: t("reportOpen") }).click();
  await expect(main.getByLabel(t("password"))).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: t("sendSavedAnswers") }).click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}\\?sent=1$`));
});

test("a finished draft whose pass is too old is read again, and can be saved", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, SYMPTOMS);
  const approve = await finishQuestions(page);
  let first: string | null = null;
  await page.route("**/api/reports/*", async (route) => {
    const sent = route.request().postDataJSON();
    first ??= sent.pass;
    if (sent.pass === first) sent.pass = "too old";
    await route.continue({ postData: JSON.stringify(sent) });
  });
  await approve.click();
  await expect(page.getByText(errorText("en", "server_error"))).toBeVisible();
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect(page).toHaveURL(/\/report\//);
  await expect(page.locator(".summary")).toBeVisible();
});

test("Back does not bring a saved draft again", async ({ page }) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await describe(page, SYMPTOMS);
  await finishQuestions(page, doctor.name);
  await page
    .getByRole("link", { name: t("navHome"), exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await page.locator('main a[href="/intake"]').first().click();
  await expect(page).toHaveURL(/\/intake$/);
  await expect(page.locator(".summary")).toBeVisible();
  await page
    .getByRole("link", { name: t("navAppointments") })
    .first()
    .click();
  await expect(page).toHaveURL(/\/appointments$/);
  await page.locator(`main a[href*="/intake?appointment=${id}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/intake\\?appointment=${id}`));
  await page
    .getByRole("button", { name: t("approveAndSend").replace("{doctor}", doctor.name) })
    .click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}\\?sent=1$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/appointments$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/intake$/);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator(".summary")).toHaveCount(0);
});

test("a change that is not saved is not lost by going on to pay", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WARNED, { paid: false });
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/\/signin/);
  const [{ submissionId }] = (await db
    .select()
    .from(appointment)
    .where(eq(appointment.id, visit.id))) as [typeof appointment.$inferSelect];
  await page.goto(`/report/${submissionId}?appointment=${visit.id}`);
  await openSummary(page);
  const pay = page.getByRole("link", { name: t("stepPay"), exact: true });
  await expect(pay).toBeVisible();
  await changeFirstLine(page, "Headache for five days");
  await expect(pay).toHaveCount(0);
  await page.getByRole("button", { name: t("saveChanges") }).click();
  await pay.click();
  await expect(page.getByRole("heading", { name: t("payTitle") })).toBeVisible();
});

test("a patient moves a visit and then cancels it", async ({ page }) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);
  const freeTimes = async () =>
    (await (await page.request.get(`/api/doctors/${doctor.id}/slots`)).json()).slots
      .length as number;
  const startsAt = async () =>
    (await db.select().from(appointment).where(eq(appointment.id, id)))[0]!.startsAt;
  const before = await startsAt();
  expect(await freeTimes()).toBe(2);

  await page.goto("/appointments");
  await page.getByRole("button", { name: t("reschedule") }).click();
  const picker = page.getByRole("dialog", { name: t("chooseTime") });
  await picker
    .getByRole("button", { name: /^\d{1,2}:\d{2}/ })
    .first()
    .click();
  await picker.getByRole("button", { name: t("confirmNewTime") }).click();
  await expect(picker.getByRole("status")).toHaveText(t("booked"));
  await picker.getByRole("button", { name: t("close") }).click();
  expect(await startsAt()).not.toEqual(before);
  expect(await freeTimes()).toBe(2);

  await page.getByRole("button", { name: t("cancel") }).click();
  await page
    .getByRole("dialog", { name: t("cancelAsk") })
    .getByRole("button", { name: t("cancel") })
    .click();
  await expect.poll(freeTimes).toBe(3);
});

test("a visitor is asked to sign in before booking", async ({ page }) => {
  const doctor = await aDoctor();
  const picker = await chooseTime(page, doctor.name);
  const signIn = picker.getByRole("link", { name: t("signInToBook") });
  await expect(signIn).toBeVisible();
  // Signing in leads back to this doctor.
  await expect(signIn).toHaveAttribute("href", /\/signin\?next=%2Fdoctors%2F/);
  await expect(picker.getByRole("button", { name: t("confirmBooking") })).toHaveCount(0);
});

test("an unverified patient cannot book", async ({ page }) => {
  const doctor = await aDoctor();
  const email = await register(page);
  const picker = await chooseTime(page, doctor.name);
  const refused = page.waitForResponse((r) => r.url().endsWith("/api/appointments"));
  await picker.getByRole("button", { name: t("confirmBooking") }).click();
  expect((await refused).status()).toBe(403);
  await expect(picker.getByRole("alert")).toHaveText(
    errorText("en", "verification_required"),
  );
  const held = await db
    .select({ id: appointment.id })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.patientId))
    .where(eq(userAccount.emailIndex, contactIndex(email)));
  expect(held).toEqual([]);
});

test("intake does not start without consent", async ({ page }) => {
  const patientId = await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("textbox", { name: t("ownWords") }).fill(SYMPTOMS);
  await page.getByRole("button", { name: t("continue") }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: errorText("en", "consent_required") }),
  ).toBeVisible();
  const direct = await page.request.post("/api/intake", {
    headers: { origin: ORIGIN },
    data: { description: SYMPTOMS, locale: "en" },
  });
  expect(await direct.json()).toEqual({ error: "consent_required" });
  expect(
    await db.$count(symptomSubmission, eq(symptomSubmission.patientId, patientId)),
  ).toBe(0);
});

test("the intake can be read in Urdu, right to left", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("textbox", { name: translator("ur")("ownWords") }),
  ).toBeVisible();
});
