/** The doctor's and the administrator's screens, and the call between two browsers. */
import "./env";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, auditEvent, callSignal, rateLimit, userAccount } from "@/db/schema";
import { grantConsent } from "@/lib/server/consent";
import { attachReport } from "@/lib/server/appointments";
import { startIntake } from "@/lib/server/intake";
import { payForVisit } from "@/lib/server/payment";
import { saveReport } from "@/lib/server/reports";
import {
  PASSWORD,
  aDoctor,
  anAdmin,
  book,
  chooseTime,
  registerAndVerify,
  signIn,
  t,
} from "./fixtures";

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

/** A second person, with their own cookies. */
async function another(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    permissions: ["camera", "microphone"],
  });
  return context.newPage();
}

/** The patient's report on a booked and paid visit, sent without the screens. */
async function sendReport(patientId: string, id: string, paid = false) {
  await grantConsent(patientId, { locale: "en" });
  const { submissionId } = await startIntake(patientId, {
    description:
      "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.",
    locale: "en",
  });
  await saveReport(patientId, submissionId, {});
  await attachReport(patientId, id, submissionId);
  if (!paid) await payForVisit(patientId, id);
}

test("a doctor joins, is approved, and opens times a patient can see", async ({
  page,
  browser,
}) => {
  const tag = String(Date.now());
  const name = `Dr. Joining ${tag}`;
  const email = `joining-${tag}@example.test`;
  await page.goto("/join");
  await page.getByLabel(t("fullName")).fill(name);
  await page.getByLabel(t("email")).fill(email);
  await page.getByLabel(t("password"), { exact: true }).fill(PASSWORD);
  await page.getByLabel("Specialty").selectOption("General Physician");
  await page.getByLabel("City").fill("Swat");
  await page.getByLabel("Qualifications").fill("MBBS");
  await page.getByLabel("PMDC registration number").fill(`JOIN-${tag}`);
  await page.getByLabel("Languages spoken").fill("Pashto");
  await page.getByLabel("Years of experience").fill("4");
  await page.getByRole("button", { name: t("register") }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Verification: pending")).toBeVisible();

  await page.getByRole("link", { name: "Open my profile" }).click();
  await page.getByLabel(/Add a document/).setInputFiles({
    name: "licence.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 licence"),
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("licence.pdf")).toBeVisible();

  const admin = await another(browser);
  await signIn(admin, (await anAdmin()).email, "/admin");
  await admin.getByRole("link", { name: /waiting for verification/ }).click();
  await admin.getByRole("searchbox").fill(`join-${tag}`);
  await admin.getByRole("button", { name: "Filter" }).click();
  const application = admin.getByRole("article");
  await expect(application).toHaveCount(1);
  await expect(application.getByRole("link", { name: "licence.pdf" })).toBeVisible();
  await application.getByRole("button", { name: "Approve" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
  // Approved, so no longer among the applications that wait.
  await expect(admin.getByText("No doctor matches.")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText("Patients cannot book you")).toBeVisible();
  await page.goto("/availability");
  const tomorrow = new Date(Date.now() + 24 * 60 * 60_000).toISOString().slice(0, 10);
  await page.getByLabel("Date").fill(tomorrow);
  await page.getByLabel("First time (PKT)").fill("15:00");
  await page.getByLabel("Visits in a row").fill("2");
  await page.getByRole("button", { name: "Open these times" }).click();
  await expect(page.getByText("Times opened.")).toBeVisible();

  const visitor = await another(browser);
  const picker = await chooseTime(visitor, name);
  await expect(picker).toBeVisible();
});

test("a doctor reviews a report, meets the patient on a call and closes the visit", async ({
  page: patient,
  browser,
}) => {
  const doctor = await aDoctor();
  const patientId = await registerAndVerify(patient);
  const id = await book(patient, doctor.name);
  await sendReport(patientId, id);

  const page = await another(browser);
  await signIn(page, doctor.email, "/dashboard");
  const waiting = page.locator("#review");
  await expect(waiting.getByRole("cell", { name: "Browser Patient" })).toBeVisible();
  await waiting.getByRole("link", { name: "Open" }).click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}$`));

  // The summary is read first; nothing has to be corrected to review it.
  await page.getByRole("button", { name: "Mark as reviewed" }).click();
  await expect(page.getByText("Reviewed by doctor", { exact: true })).toBeVisible();

  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, id));
  await patient.goto(`/appointments/${id}/call`);
  await patient.getByRole("button", { name: t("joinCall") }).click();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Join the call" }).click();
  await page.getByRole("button", { name: t("joinCall") }).click();
  for (const side of [patient, page]) {
    await expect(side.getByRole("status")).toContainText(t("connected"));
    // The other person's picture arrives and moves.
    await expect
      .poll(() =>
        side
          .locator("video.big")
          .evaluate(
            (video: HTMLVideoElement) => video.videoWidth > 0 && video.currentTime,
          ),
      )
      .toBeGreaterThan(0);
  }
  await page.getByRole("button", { name: t("leaveCall") }).click();
  await expect(patient.getByText(t("peerLeft"))).toBeVisible();

  await page.getByLabel("Consultation notes").fill("Rest and fluids.");
  await page.getByRole("button", { name: "Complete the consultation" }).click();
  await expect(page.getByText("Consultation completed.")).toBeVisible();

  await page.goto("/patients");
  await page
    .getByRole("row")
    .filter({ hasText: "Browser Patient" })
    .getByRole("link", { name: "History" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/patients/${patientId}$`));
  await expect(page.getByText("Rest and fluids.")).toBeVisible();

  // Another doctor finds neither the person nor the visit.
  const other = await another(browser);
  await signIn(other, (await aDoctor()).email, "/dashboard");
  await other.goto("/patients");
  await expect(other.getByText("Nobody has booked you yet.")).toBeVisible();
  for (const path of [`/patients/${patientId}`, `/appointments/${id}`]) {
    expect((await other.request.get(path)).status(), path).toBe(404);
  }
});

test("a report that arrives during the call tells the doctor to read it first", async ({
  page: patient,
  browser,
}) => {
  const startsAt = (when: Date) =>
    db.update(appointment).set({ startsAt: when }).where(eq(appointment.id, id));
  const doctor = await aDoctor();
  const patientId = await registerAndVerify(patient);
  const id = await book(patient, doctor.name);
  await payForVisit(patientId, id);
  await startsAt(new Date());
  const page = await another(browser);
  await signIn(page, doctor.email, "/dashboard");
  await page.goto(`/appointments/${id}/call`);
  await page.getByRole("button", { name: t("joinCall") }).click();
  await expect(page.getByText(t("waitingFor"))).toBeVisible();

  // As in a demo whose calls are open long before the visit (ADR-0024).
  await startsAt(new Date(Date.now() + 3_600_000));
  await sendReport(patientId, id, true);
  await startsAt(new Date());
  const unread = page
    .getByRole("alert")
    .filter({ hasText: t("err_report_not_reviewed") });
  await expect(unread).toBeVisible();
  await db
    .update(appointment)
    .set({ reviewedAt: new Date() })
    .where(eq(appointment.id, id));
  await expect(unread).toBeHidden();
});

/** A patient and a doctor, each in front of the button that joins their call. */
async function beforeACall(patient: Page, browser: Browser) {
  const doctor = await aDoctor();
  const patientId = await registerAndVerify(patient);
  const id = await book(patient, doctor.name);
  await payForVisit(patientId, id);
  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, id));
  const page = await another(browser);
  await signIn(page, doctor.email, "/dashboard");
  return { id, page };
}

async function join(side: Page, id: string) {
  await side.goto(`/appointments/${id}/call`);
  await side.getByRole("button", { name: t("joinCall") }).click();
}

/** Lets a test break this page's line, as when a phone loses its network. */
async function holdLine(side: Page) {
  await side.addInitScript(() => {
    const Real = RTCPeerConnection;
    window.RTCPeerConnection = class extends Real {
      constructor(config?: RTCConfiguration) {
        super(config);
        Object.assign(window, { lastPeer: this });
      }
    };
  });
}

const cutLine = (side: Page) =>
  side.evaluate(() =>
    (window as unknown as { lastPeer: RTCPeerConnection }).lastPeer.close(),
  );

async function bothConnected(...sides: Page[]) {
  for (const side of sides) {
    await expect(side.getByRole("status")).toContainText(t("connected"), {
      timeout: 30_000,
    });
  }
}

test("a call that drops comes back without anybody joining again", async ({
  page: patient,
  browser,
}) => {
  const { id, page } = await beforeACall(patient, browser);
  await holdLine(page);
  await join(patient, id);
  await join(page, id);
  for (const side of [patient, page]) {
    await expect(side.getByRole("status")).toContainText(t("connected"));
  }

  // As when a phone loses its network: the other side hears nothing any more.
  await cutLine(page);
  await expect(patient.getByText(t("connectingAgain"))).toBeVisible({ timeout: 40_000 });
  await expect(patient.getByRole("status")).toContainText(t("connected"));
  const picture = page.locator("video.big");
  const time = () => picture.evaluate((video: HTMLVideoElement) => video.currentTime);
  const before = await time();
  await expect.poll(time).not.toBe(before);

  const joins = await db
    .select({ id: auditEvent.id })
    .from(auditEvent)
    .where(and(eq(auditEvent.subjectId, id), eq(auditEvent.action, "call.joined")));
  expect(joins).toHaveLength(2);
});

test("a call that cannot connect says so, and can be tried again", async ({
  page: patient,
  browser,
}) => {
  const { id, page } = await beforeACall(patient, browser);
  // As when both networks refuse a direct path and there is no relay.
  await patient.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(
      RTCPeerConnection.prototype,
      "connectionState",
    )!;
    Object.assign(window, { noWay: true });
    Object.defineProperty(RTCPeerConnection.prototype, "connectionState", {
      get(this: RTCPeerConnection) {
        return "noWay" in window && window.noWay ? "failed" : real.get!.call(this);
      },
    });
  });
  await join(patient, id);
  await join(page, id);
  const problem = patient.getByRole("alert").filter({ hasText: t("callFailed") });
  await expect(problem).toBeVisible();

  await patient.evaluate(() => Object.assign(window, { noWay: false }));
  await patient.getByRole("button", { name: t("tryAgain") }).click();
  for (const side of [patient, page]) {
    await expect(side.getByRole("status")).toContainText(t("connected"));
  }
  await expect(problem).toBeHidden();
});

for (const away of ["the patient", "the doctor"]) {
  test(`a call comes back after ${away} was without internet for minutes`, async ({
    page: patient,
    browser,
  }) => {
    const { id, page } = await beforeACall(patient, browser);
    await holdLine(page);
    await patient.clock.install();
    await join(patient, id);
    await join(page, id);
    await bothConnected(patient, page);

    const side = away === "the patient" ? patient : page;
    await side.route(`**/api/appointments/${id}/call*`, (route) => route.abort());
    await cutLine(page);
    await expect(patient.getByText(t("connectingAgain"))).toBeVisible({
      timeout: 40_000,
    });
    // The patient's page joined first, so it makes the offers until it gives up.
    const failed = patient.getByRole("alert").filter({ hasText: t("callFailed") });
    await expect(async () => {
      await patient.clock.fastForward(60_000);
      await expect(failed).toBeVisible({ timeout: 500 });
    }).toPass();

    await side.unroute(`**/api/appointments/${id}/call*`);
    await bothConnected(patient, page);
    await expect(failed).toBeHidden();
  });
}

test("a browser that refuses to make a line ends in Try again, not in waiting", async ({
  page: patient,
  browser,
}) => {
  const { id, page } = await beforeACall(patient, browser);
  await patient.addInitScript(() => {
    const Real = RTCPeerConnection;
    Object.assign(window, { refuses: true });
    window.RTCPeerConnection = class extends Real {
      constructor(config?: RTCConfiguration) {
        if ("refuses" in window && window.refuses) throw new SyntaxError("no");
        super(config);
      }
    };
  });
  await join(patient, id);
  await join(page, id);
  await expect(
    patient.getByRole("alert").filter({ hasText: t("callFailed") }),
  ).toBeVisible();

  await patient.evaluate(() => Object.assign(window, { refuses: false }));
  await patient.getByRole("button", { name: t("tryAgain") }).click();
  await bothConnected(patient, page);
});

test("a browser without calls says which ones to use, before anybody is called", async ({
  page: patient,
  browser,
}) => {
  const { id } = await beforeACall(patient, browser);
  await patient.addInitScript(() => Reflect.deleteProperty(window, "RTCPeerConnection"));
  await join(patient, id);
  await expect(
    patient.getByRole("alert").filter({ hasText: t("noCallsHere") }),
  ).toBeVisible();
  expect(await kinds(id)).toEqual([]);
});

/** What the two sides have sent each other so far. */
async function kinds(id: string) {
  const rows = await db
    .select({ kind: callSignal.kind })
    .from(callSignal)
    .where(eq(callSignal.appointmentId, id))
    .orderBy(asc(callSignal.id));
  return rows.map((row) => row.kind);
}

test("whoever closes or reloads the page has left, and the other side is told", async ({
  page: patient,
  browser,
}) => {
  const { id, page } = await beforeACall(patient, browser);
  await join(patient, id);
  await join(page, id);
  await bothConnected(patient, page);
  await patient.reload();
  await expect(page.getByText(t("peerLeft"))).toBeVisible();

  await patient.getByRole("button", { name: t("joinCall") }).click();
  await bothConnected(patient, page);
  await patient.close();
  await expect(page.getByText(t("peerLeft"))).toBeVisible();
});

test("leaving while Try again is under way leaves the other side with nobody to wait for", async ({
  page: patient,
  browser,
}) => {
  const { id, page } = await beforeACall(patient, browser);
  await patient.addInitScript(() => {
    Object.defineProperty(RTCPeerConnection.prototype, "connectionState", {
      get: () => "failed",
    });
  });
  await join(patient, id);
  await join(page, id);
  const again = patient.getByRole("button", { name: t("tryAgain") });
  await expect(again).toBeVisible();

  let letGo = () => {};
  const held = new Promise<void>((done) => (letGo = done));
  await patient.route(`**/api/appointments/${id}/call`, async (route) => {
    if (route.request().postDataJSON().kind === "join") await held;
    await route.continue();
  });
  await again.click();
  await patient.getByRole("button", { name: t("leaveCall") }).click();
  await expect(page.getByText(t("peerLeft"))).toBeVisible();
  letGo();
  await expect.poll(async () => (await kinds(id)).slice(-2)).toContain("join");
  await expect.poll(async () => (await kinds(id)).at(-1)).toBe("leave");
  await expect(page.getByText(t("peerLeft"))).toBeVisible();
});

test("a question to the server that gets no answer is asked again", async ({
  page: patient,
  browser,
}) => {
  const { id, page } = await beforeACall(patient, browser);
  let stuck = false;
  await patient.route(`**/api/appointments/${id}/call?after=*`, async (route) => {
    if (stuck) return route.continue();
    stuck = true;
  });
  await join(patient, id);
  await join(page, id);
  await bothConnected(patient, page);
});

test("an administrator finds a patient, stops the account and sees nothing clinical", async ({
  page: patient,
  browser,
}) => {
  const doctor = await aDoctor();
  const name = `Findable ${Date.now()}`;
  const patientId = await registerAndVerify(patient, name);
  const [account] = await db
    .select()
    .from(userAccount)
    .where(eq(userAccount.id, patientId));
  const email = account!.email!;
  const id = await book(patient, doctor.name);
  await sendReport(patientId, id);

  const page = await another(browser);
  await signIn(page, (await anAdmin()).email, "/admin");
  await page.getByRole("link", { name: /^\d+\s*Patients$/ }).click();
  await page.getByRole("searchbox").fill(email);
  await page.getByRole("button", { name: "Filter" }).click();
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("p•••@example.test");
  await expect(page.getByRole("table")).not.toContainText(email);
  // The search itself stays out of the address, and so out of logs and the history.
  await expect(page).toHaveURL(/\?q=/);
  expect(decodeURIComponent(page.url())).not.toContain(email.split("@")[0]);
  await expect(page.getByRole("searchbox")).toHaveValue(email);

  await row.getByRole("button", { name: "Deactivate" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(row).toContainText("Deactivated");
  await patient.goto("/appointments");
  await expect(patient).toHaveURL(/\/signin/);

  await page.goto("/admin/appointments?status=cancelled");
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText(
    doctor.name,
  );
  for (const path of ["/admin", "/admin/patients", "/admin/doctors"]) {
    expect(await (await page.request.get(path)).text(), path).not.toContain("cough");
  }
  // The visit itself does not open for an administrator.
  await page.goto(`/appointments/${id}`);
  await expect(page).toHaveURL(/\/admin$/);

  const doctorPage = await another(browser);
  await signIn(doctorPage, doctor.email, "/dashboard");
  await expect(doctorPage.getByText("Nothing more today.")).toBeVisible();
  const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
  expect(visit!.status).toBe("cancelled");
});

test("a patient removes the account, and nothing of it is left", async ({ page }) => {
  const doctor = await aDoctor();
  const patientId = await registerAndVerify(page);
  const id = await book(page, doctor.name);
  await sendReport(patientId, id);

  await page.goto("/profile");
  await page.getByText(t("removeAccount"), { exact: true }).first().click();
  const form = page.locator("details form");
  await form.getByLabel(t("password")).fill("not-the-password");
  await form.getByRole("button", { name: t("removeAccount") }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel(t("password")).fill(PASSWORD);
  await form.getByRole("button", { name: t("removeAccount") }).click();
  await expect(page).toHaveURL(/\/signin\?removed=1$/);
  await expect(page.getByText(t("accountRemoved"))).toBeVisible();

  expect(await db.$count(userAccount, eq(userAccount.id, patientId))).toBe(0);
  expect(await db.$count(appointment, eq(appointment.patientId, patientId))).toBe(0);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/signin/);
});
