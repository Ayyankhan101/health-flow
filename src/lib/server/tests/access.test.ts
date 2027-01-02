/**
 * DR-04: who may reach what. Route handlers are called with real sessions, so the
 * role on the route and the ownership check behind it are both exercised.
 */
import { readdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import {
  appointment,
  auditEvent,
  availabilitySlot,
  consultationNote,
  doctorDocument,
  patientFile,
  prescription,
  reportVersion,
  symptomSubmission,
  userAccount,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import * as adminDecisionRoute from "@/app/api/admin/[resource]/[id]/route";
import * as actionRoute from "@/app/api/appointments/[id]/[action]/route";
import * as callRoute from "@/app/api/appointments/[id]/call/route";
import * as visitFileRoute from "@/app/api/appointments/[id]/files/[fileId]/route";
import * as bookingRoute from "@/app/api/appointments/route";
import * as consentRoute from "@/app/api/consent/route";
import * as questionsRoute from "@/app/api/doctor/questions/route";
import * as translateQuestionRoute from "@/app/api/doctor/questions/translate/route";
import * as doctorSlotRoute from "@/app/api/doctor/slots/[id]/route";
import * as doctorRoute from "@/app/api/doctor/[resource]/route";
import * as freeTimesRoute from "@/app/api/doctors/[id]/slots/route";
import * as openFileRoute from "@/app/api/files/[id]/open/route";
import * as ownFileRoute from "@/app/api/files/[id]/route";
import * as addFileRoute from "@/app/api/files/route";
import * as answerRoute from "@/app/api/intake/[id]/route";
import * as intakeRoute from "@/app/api/intake/route";
import * as speechRoute from "@/app/api/intake/speech/route";
import * as transcribeRoute from "@/app/api/intake/transcribe/route";
import * as notificationsRoute from "@/app/api/notifications/route";
import * as wholeRecordRoute from "@/app/api/profile/record/route";
import * as profileRoute from "@/app/api/profile/route";
import * as openReportRoute from "@/app/api/reports/[id]/open/route";
import * as reportRoute from "@/app/api/reports/[id]/route";
import * as verificationRoute from "@/app/api/verification/route";
import { errorText, translator } from "@/i18n/app";
import { login } from "../accounts";
import { adminOverview } from "../admin-dashboard";
import { adminAppointments, bookAppointment, doctorAppointments } from "../appointments";
import {
  activityCounts,
  decideDoctor,
  listDoctorApplications,
  listPatients,
  readDoctorDocument,
} from "../admin";
import { grantConsent, withdrawConsent } from "../consent";
import { addDoctorDocument } from "../doctors";
import { finishConsultation } from "../consultation";
import { addPatientFile, filesForDoctor } from "../files";
import { startIntake } from "../intake";
import { payForVisit } from "../payment";
import { updatePatientProfile } from "../profile";
import { patientHistory } from "../records";
import { saveReport } from "../reports";
import { appointmentReport, auditVisitRead, reviewReport } from "../review";
import { PASSWORD, aPatient, aSlot, anAdmin, anApprovedDoctor } from "./fixtures";

const session = vi.hoisted(() => ({ token: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (session.token ? { value: session.token } : undefined),
    set: () => {},
    delete: () => {},
  }),
  headers: async () => new Headers(),
}));

const SYMPTOMS =
  "I have a ZQSYMPTOM cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";
/** Nothing with one of these may reach the wrong person. */
const MARKERS = ["ZQSYMPTOM", "ZQCONDITION", "ZQNOTE", "ZQMEDICINE", "ZQREASON"];
/** The same for a file, whose name and content are both the patient's. */
const FILE = {
  filename: "ZQPAPER.pdf",
  data: Buffer.from("%PDF-1.4 ZQSCAN").toString("base64"),
};

type Role = "patient" | "doctor" | "admin";

async function signIn(userId: string) {
  const [account] = await db.select().from(userAccount).where(eq(userAccount.id, userId));
  const { token } = await login({ identifier: account!.email!, password: PASSWORD });
  return token;
}

async function aReport(patientId: string) {
  await grantConsent(patientId, { locale: "en" });
  const { submissionId } = await startIntake(patientId, {
    description: SYMPTOMS,
    locale: "en",
  });
  await saveReport(patientId, submissionId, {});
  return submissionId;
}

async function aVisit(patientId: string, doctorId: string, hours: number) {
  const submissionId = await aReport(patientId);
  const slot = await aSlot(doctorId, hours);
  const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
  return { id, submissionId, startsAt: slot.startsAt };
}

/** Patient A has seen doctor A once and holds a visit that is about to start. */
async function aWorld() {
  const patientA = await aPatient("Patient A");
  const patientB = await aPatient("Patient B");
  const doctorA = await anApprovedDoctor({ fullName: "Dr A" });
  const doctorB = await anApprovedDoctor({ fullName: "Dr B" });
  const admin = await anAdmin();
  await updatePatientProfile(patientA, {
    fullName: "Patient A",
    email: "a@example.test",
    mobile: "",
    dateOfBirth: "",
    gender: "female",
    knownConditions: "ZQCONDITION",
  });
  const past = await aVisit(patientA, doctorA, 2);
  await reviewReport(doctorA, past.id, { duration: "3 days" }, { duration: "ZQREASON" });
  await finishConsultation(
    doctorA,
    past.id,
    {
      notes: "ZQNOTE",
      prescription: [
        { medicine: "ZQMEDICINE", dose: "1", frequency: "daily", duration: "2 days" },
      ],
    },
    past.startsAt,
  );
  const live = await aVisit(patientA, doctorA, 0.1);
  const fileA = (await addPatientFile(patientA, FILE)).id;
  const freeOfA = await aSlot(doctorA, 48);
  const draftA = await startIntake(patientA, { description: "a cough", locale: "en" });
  return {
    patientA,
    patientB,
    doctorA,
    doctorB,
    admin,
    past,
    live,
    fileA,
    freeOfA,
    draftA: draftA.submissionId,
    token: {
      patientA: await signIn(patientA),
      patientB: await signIn(patientB),
      doctorA: await signIn(doctorA),
      doctorB: await signIn(doctorB),
      admin: await signIn(admin),
    },
  };
}
type World = Awaited<ReturnType<typeof aWorld>>;

type Handler = (request: Request, context: never) => Promise<Response>;

async function call(
  token: string | null,
  handler: unknown,
  params: Record<string, string> = {},
  body?: unknown,
  method = "POST",
) {
  session.token = token;
  const request = new Request("http://app.test/api", {
    method,
    headers: { "content-type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
  const response = await (handler as Handler)(request, {
    params: Promise.resolve(params),
  } as never);
  const text = await response.text();
  return { status: response.status, text };
}

/** Every handler that needs a signed-in person, and which roles it is for. */
const GUARDED: [string, string, unknown, Record<string, string>, Role[]][] = [
  [
    "admin/[resource]/[id]",
    "GET",
    adminDecisionRoute.GET,
    { resource: "documents" },
    ["admin"],
  ],
  [
    "admin/[resource]/[id]",
    "POST",
    adminDecisionRoute.POST,
    { resource: "doctors" },
    ["admin"],
  ],
  ...["cancel"].map(
    (action) =>
      [
        "appointments/[id]/[action]",
        "POST",
        actionRoute.POST,
        { action },
        ["patient", "doctor", "admin"],
      ] as (typeof GUARDED)[number],
  ),
  ...["reschedule", "pay", "attach"].map(
    (action) =>
      [
        "appointments/[id]/[action]",
        "POST",
        actionRoute.POST,
        { action },
        ["patient"],
      ] as (typeof GUARDED)[number],
  ),
  ...["missed", "review", "translate", "finish", "note", "prescription"].map(
    (action) =>
      [
        "appointments/[id]/[action]",
        "POST",
        actionRoute.POST,
        { action },
        ["doctor"],
      ] as (typeof GUARDED)[number],
  ),
  ["appointments/[id]/call", "GET", callRoute.GET, {}, ["patient", "doctor"]],
  ["appointments/[id]/call", "POST", callRoute.POST, {}, ["patient", "doctor"]],
  [
    "appointments/[id]/files/[fileId]",
    "GET",
    visitFileRoute.GET,
    { fileId: "00000000-0000-4000-8000-000000000000" },
    ["doctor"],
  ],
  ["appointments", "POST", bookingRoute.POST, {}, ["patient"]],
  ["consent", "POST", consentRoute.POST, {}, ["patient"]],
  ["consent", "DELETE", consentRoute.DELETE, {}, ["patient"]],
  ["doctor/questions", "POST", questionsRoute.POST, {}, ["doctor"]],
  ["doctor/questions", "DELETE", questionsRoute.DELETE, {}, ["doctor"]],
  ["doctor/questions/translate", "POST", translateQuestionRoute.POST, {}, ["doctor"]],
  ["doctor/slots/[id]", "DELETE", doctorSlotRoute.DELETE, {}, ["doctor"]],
  ["doctor/[resource]", "POST", doctorRoute.POST, { resource: "profile" }, ["doctor"]],
  ["files", "POST", addFileRoute.POST, {}, ["patient"]],
  ["files/[id]", "DELETE", ownFileRoute.DELETE, {}, ["patient"]],
  ["files/[id]/open", "POST", openFileRoute.POST, {}, ["patient"]],
  ["intake/[id]", "POST", answerRoute.POST, {}, ["patient"]],
  ["intake/[id]", "DELETE", answerRoute.DELETE, {}, ["patient"]],
  ["intake", "POST", intakeRoute.POST, {}, ["patient"]],
  ["intake/speech", "GET", speechRoute.GET, {}, ["patient"]],
  ["intake/transcribe", "POST", transcribeRoute.POST, {}, ["patient"]],
  ["notifications", "POST", notificationsRoute.POST, {}, ["patient", "doctor", "admin"]],
  ["profile", "PUT", profileRoute.PUT, {}, ["patient"]],
  ["profile", "DELETE", profileRoute.DELETE, {}, ["patient"]],
  ["profile/record", "POST", wholeRecordRoute.POST, {}, ["patient"]],
  ["reports/[id]", "POST", reportRoute.POST, {}, ["patient"]],
  ["reports/[id]/open", "POST", openReportRoute.POST, {}, ["patient"]],
  ["verification", "POST", verificationRoute.POST, {}, ["patient"]],
];

/** Open to anyone by design: sign-in, preferences, health and a doctor's free times. */
const PUBLIC = ["auth/[action]", "doctors/[id]/slots", "health", "locale", "theme"];

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.unstubAllEnvs();
  session.token = null;
});

describe("every API route", () => {
  it("is listed here, as guarded or as public", () => {
    const found = readdirSync("src/app/api", { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith("route.ts"))
      .map((file) => file.replace(/\/route\.ts$/, ""));
    const listed = new Set([...GUARDED.map(([path]) => path), ...PUBLIC]);
    expect(found.sort()).toEqual([...listed].sort());
  });

  it("refuses strangers and every other role", async () => {
    const world = await aWorld();
    const tokens = {
      patient: world.token.patientA,
      doctor: world.token.doctorA,
      admin: world.token.admin,
    };
    for (const [path, method, handler, params, roles] of GUARDED) {
      const label = `${method} ${path} ${params.action ?? ""}`;
      const at = { id: world.live.id, ...params };
      const anonymous = await call(null, handler, at, {}, method);
      expect(anonymous.status, label).toBe(401);
      for (const role of ["patient", "doctor", "admin"] as const) {
        if (roles.includes(role)) continue;
        const refused = await call(tokens[role], handler, at, {}, method);
        expect(refused, `${role}: ${label}`).toEqual({
          status: 403,
          text: JSON.stringify({ error: "forbidden" }),
        });
      }
    }
  });
});

describe("a doctor's free times", () => {
  it("leave out a time that the one who asks still has a visit in", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const doctorId = await anApprovedDoctor();
    const [patientId, other] = [await aPatient(), await aPatient()];
    const slot = await aSlot(doctorId);
    await bookAppointment(
      patientId,
      { slotId: slot.id },
      new Date(Date.now() - 16 * 60_000),
    );
    const timesFor = async (token: string | null) => {
      const { text } = await call(token, freeTimesRoute.GET, { id: doctorId }, {}, "GET");
      return (JSON.parse(text) as { slots: { id: string }[] }).slots.map(({ id }) => id);
    };
    expect(await timesFor(null)).toEqual([slot.id]);
    expect(await timesFor(await signIn(other))).toEqual([slot.id]);
    expect(await timesFor(await signIn(patientId))).toEqual([]);
  });
});

const notFound = { status: 404, text: JSON.stringify({ error: "not_found" }) };

async function state() {
  return {
    appointments: await db.select().from(appointment).orderBy(appointment.id),
    slots: await db.select().from(availabilitySlot).orderBy(availabilitySlot.id),
    drafts: await db.select().from(symptomSubmission).orderBy(symptomSubmission.id),
    versions: await db.select().from(reportVersion).orderBy(reportVersion.id),
    notes: await db.select().from(consultationNote).orderBy(consultationNote.id),
    prescriptions: await db.select().from(prescription).orderBy(prescription.id),
    files: await db.select().from(patientFile).orderBy(patientFile.id),
  };
}

/** The pass that a patient gets for their own files, with their record. */
async function filesPass(token: string) {
  const { text } = await call(token, wholeRecordRoute.POST, {}, { password: PASSWORD });
  return (JSON.parse(text) as { filesPass: string }).filesPass;
}

const visitFile = (token: string, id: string, fileId: string) =>
  call(token, visitFileRoute.GET, { id, fileId }, undefined, "GET");

const action = (world: World, token: string, id: string, name: string, body = {}) =>
  call(token, actionRoute.POST, { id, action: name }, body);

describe("patient against patient", () => {
  it("cannot touch another patient's visit, report or intake", async () => {
    const world = await aWorld();
    const stranger = world.token.patientB;
    await grantConsent(world.patientB, { locale: "en" });
    const own = await aReport(world.patientB);
    const before = await state();
    const { live } = world;
    const attempts = {
      cancel: await action(world, stranger, live.id, "cancel"),
      reschedule: await action(world, stranger, live.id, "reschedule", {
        slotId: world.freeOfA.id,
      }),
      pay: await action(world, stranger, live.id, "pay"),
      attach: await action(world, stranger, live.id, "attach", { submissionId: own }),
      attachTheirs: await action(world, stranger, live.id, "attach", {
        submissionId: live.submissionId,
      }),
      bookTheirReport: await call(
        stranger,
        bookingRoute.POST,
        {},
        {
          slotId: world.freeOfA.id,
          submissionId: live.submissionId,
        },
      ),
      report: await call(stranger, reportRoute.POST, { id: live.submissionId }, {}),
      openReport: await call(
        stranger,
        openReportRoute.POST,
        { id: live.submissionId },
        { password: PASSWORD },
      ),
      answer: await call(
        stranger,
        answerRoute.POST,
        { id: world.draftA },
        { skip: true },
      ),
      change: await call(
        stranger,
        answerRoute.POST,
        { id: world.draftA },
        { change: "duration" },
      ),
      remove: await call(
        stranger,
        answerRoute.DELETE,
        { id: world.draftA },
        {},
        "DELETE",
      ),
      callRead: await call(stranger, callRoute.GET, { id: live.id }, undefined, "GET"),
      callSend: await call(stranger, callRoute.POST, { id: live.id }, { kind: "join" }),
      openFile: await call(
        stranger,
        openFileRoute.POST,
        { id: world.fileA },
        { pass: await filesPass(stranger) },
      ),
      removeFile: await call(
        stranger,
        ownFileRoute.DELETE,
        { id: world.fileA },
        {},
        "DELETE",
      ),
    };
    for (const [name, result] of Object.entries(attempts)) {
      expect(result, name).toEqual(notFound);
    }
    expect(await state()).toEqual(before);

    // The same requests are good ones from the person they belong to.
    const owner = world.token.patientA;
    const pass = await filesPass(owner);
    const opened = await call(owner, openFileRoute.POST, { id: world.fileA }, { pass });
    expect(opened).toEqual({ status: 200, text: "%PDF-1.4 ZQSCAN" });
    expect(
      (await call(owner, ownFileRoute.DELETE, { id: world.fileA }, {}, "DELETE")).status,
    ).toBe(200);
    expect(
      (await call(owner, callRoute.POST, { id: live.id }, { kind: "join" })).status,
    ).toBe(200);
    expect(
      (await call(owner, answerRoute.POST, { id: world.draftA }, { skip: true })).status,
    ).toBe(200);
    const changed = await call(
      owner,
      answerRoute.POST,
      { id: world.draftA },
      { change: "duration" },
    );
    expect(JSON.parse(changed.text)).toMatchObject({ question: { slot: "duration" } });
    expect(
      (await call(owner, answerRoute.DELETE, { id: world.draftA }, {}, "DELETE")).status,
    ).toBe(200);
    expect((await action(world, owner, live.id, "cancel")).status).toBe(200);
  });
});

describe("doctor against doctor", () => {
  it("cannot touch another doctor's visit or free time", async () => {
    const world = await aWorld();
    const other = world.token.doctorB;
    const before = await state();
    const { live, past } = world;
    const attempts = {
      cancel: await action(world, other, live.id, "cancel"),
      missed: await action(world, other, live.id, "missed"),
      review: await action(world, other, live.id, "review", { version: 2 }),
      translate: await action(world, other, live.id, "translate"),
      finish: await action(world, other, live.id, "finish", { notes: "x" }),
      note: await action(world, other, past.id, "note", { notes: "x" }),
      prescription: await action(world, other, past.id, "prescription", {
        prescription: [{ medicine: "x", dose: "x", frequency: "x", duration: "x" }],
      }),
      callRead: await call(other, callRoute.GET, { id: live.id }, undefined, "GET"),
      callSend: await call(other, callRoute.POST, { id: live.id }, { kind: "join" }),
      slot: await call(
        other,
        doctorSlotRoute.DELETE,
        { id: world.freeOfA.id },
        {},
        "DELETE",
      ),
      file: await visitFile(other, live.id, world.fileA),
    };
    for (const [name, result] of Object.entries(attempts)) {
      expect(result, name).toEqual(notFound);
    }
    expect(await state()).toEqual(before);
    await expect(patientHistory(world.doctorB, world.patientA)).rejects.toMatchObject({
      code: "not_found",
    });

    const owner = world.token.doctorA;
    expect(await visitFile(owner, live.id, world.fileA)).toEqual({
      status: 200,
      text: "%PDF-1.4 ZQSCAN",
    });
    const { version } = await appointmentReport(world.doctorA, live.id);
    expect((await action(world, owner, live.id, "review", { version })).status).toBe(200);
    expect((await action(world, owner, past.id, "note", { notes: "y" })).status).toBe(
      200,
    );
    expect((await action(world, owner, live.id, "finish", { notes: "y" })).status).toBe(
      200,
    );
  });

  it("sees another doctor's visits only with consent and a visit of their own", async () => {
    const world = await aWorld();
    const slot = await aSlot(world.doctorB, 30);
    const { id } = await bookAppointment(world.patientA, { slotId: slot.id });
    const shared = await patientHistory(world.doctorB, world.patientA);
    expect(shared.records.map((entry) => entry.appointmentId)).toEqual([world.past.id]);
    expect(JSON.stringify(shared)).not.toContain("ZQREASON");

    await withdrawConsent(world.patientA);
    expect((await patientHistory(world.doctorB, world.patientA)).records).toEqual([]);

    for (const status of ["cancelled", "missed"] as const) {
      await db.update(appointment).set({ status }).where(eq(appointment.id, id));
      await expect(patientHistory(world.doctorB, world.patientA)).rejects.toMatchObject({
        code: "not_found",
      });
    }
  });
});

describe("an administrator and clinical content", () => {
  it("gets none of it from any route or list", async () => {
    const world = await aWorld();
    const seen: string[] = [];
    for (const [, method, handler, params] of GUARDED) {
      const result = await call(
        world.token.admin,
        handler,
        { id: world.past.id, ...params },
        {},
        method,
      );
      seen.push(result.text);
    }
    const patients = await listPatients();
    const visits = await adminAppointments();
    await addDoctorDocument(world.doctorA, {
      filename: "licence.pdf",
      contentType: "application/pdf",
      data: Buffer.from("%PDF-1.4 licence").toString("base64"),
    });
    const [{ id: documentId } = { id: "" }] = await db.select().from(doctorDocument);
    const document = await call(
      world.token.admin,
      adminDecisionRoute.GET,
      { resource: "documents", id: documentId },
      undefined,
      "GET",
    );
    expect(document.status).toBe(200);
    seen.push(
      JSON.stringify([
        patients,
        visits,
        await listDoctorApplications(),
        await activityCounts(),
        await adminOverview(84),
      ]),
      document.text,
    );
    const treating = JSON.stringify([
      await patientHistory(world.doctorA, world.patientA),
      await appointmentReport(world.doctorA, world.past.id),
      await filesForDoctor(world.doctorA, world.live.id),
      (await visitFile(world.token.doctorA, world.live.id, world.fileA)).text,
    ]);
    for (const marker of [...MARKERS, "ZQPAPER", "ZQSCAN"]) {
      expect(treating).toContain(marker);
      expect(seen.join()).not.toContain(marker);
    }
    expect(Object.keys(patients[0]!).sort()).toEqual([
      "active",
      "createdAt",
      "email",
      "id",
      "mobile",
      "name",
    ]);
    expect(Object.keys(visits[0]!).sort()).toEqual([
      "canCancel",
      "doctorName",
      "id",
      "patientName",
      "startsAt",
      "status",
    ]);
  });
});

type Page = (props: never) => Promise<unknown>;
type Shown = { type?: unknown; props?: unknown };

const loadPage = async (path: string) =>
  (await import(/* @vite-ignore */ `../../../app/${path}page`)).default as Page;

/** What a page puts on the screen for this person; it throws where the page refuses. */
async function pageFor(token: string | null, path: string, id = "") {
  session.token = token;
  const page = await loadPage(path);
  const shown = (await page({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve({}),
  } as never)) as Shown;
  // One component deeper: each side of a visit is a component of its own.
  if (typeof shown.type !== "function") return shown;
  const inner = ["PatientVisitPage", "AwaitingPayment", "MissedVisit"];
  if (!inner.includes(shown.type.name)) return shown;
  return (await (shown.type as (props: unknown) => unknown)(shown.props)) as Shown;
}

/** What the page does for this person: shows itself, is not found, or redirects. */
async function open(token: string | null, path: string, id = "") {
  try {
    await pageFor(token, path, id);
    return "shown";
  } catch (error) {
    const digest = String((error as { digest?: string }).digest);
    if (digest.includes("NEXT_REDIRECT")) return `to ${digest.split(";")[2]}`;
    if (digest.includes("404")) return "not found";
    throw error;
  }
}

describe("a visit waiting for payment", () => {
  it("shows the doctor who and when, and no clinical content, until it is paid", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const patient = await aPatient("Patient C");
    const doctor = await anApprovedDoctor();
    const visit = await aVisit(patient, doctor, 0.1);
    await db.update(symptomSubmission).set({ redFlagRuleId: "chest_pain" });
    const token = await signIn(doctor);

    const [listed] = await doctorAppointments(doctor);
    expect(Object.keys(listed!).sort()).toEqual([
      "awaitsPayment",
      "durationMinutes",
      "hasReport",
      "id",
      "patientId",
      "patientName",
      "redFlag",
      "reviewed",
      "startsAt",
      "status",
    ]);
    expect(listed).toMatchObject({
      awaitsPayment: true,
      hasReport: false,
      redFlag: null,
      reviewed: false,
    });
    const flagReads = (await db.select().from(auditEvent)).filter(
      (event) => event.action === "warning_flag.viewed",
    );
    expect(flagReads).toEqual([]);

    const refused = { status: 402, text: JSON.stringify({ error: "payment_required" }) };
    const at = { id: visit.id };
    for (const name of ["review", "translate", "finish"]) {
      const result = await call(
        token,
        actionRoute.POST,
        { ...at, action: name },
        { notes: "x" },
      );
      expect(result, name).toEqual(refused);
    }
    expect(await call(token, callRoute.POST, at, { kind: "join" })).toEqual(refused);
    expect(await call(token, callRoute.GET, at, undefined, "GET")).toEqual(refused);
    const file = await addPatientFile(patient, FILE);
    expect(await visitFile(token, visit.id, file.id)).toEqual(refused);
    await expect(appointmentReport(doctor, visit.id)).rejects.toMatchObject({
      code: "payment_required",
    });
    await expect(patientHistory(doctor, patient)).rejects.toMatchObject({
      code: "not_found",
    });

    await payForVisit(patient, visit.id);
    await expect(appointmentReport(doctor, visit.id)).resolves.toBeTruthy();
    expect((await visitFile(token, visit.id, file.id)).status).toBe(200);
    await expect(patientHistory(doctor, patient)).resolves.toBeTruthy();
  });

  it("opens no page with clinical content to the doctor, and none to anybody else", async () => {
    const world = await aWorld();
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const patient = await aPatient("Patient C");
    const { id, submissionId } = await aVisit(patient, world.doctorB, 0.1);
    await addPatientFile(patient, FILE);
    const { token } = world;
    const own = await signIn(patient);
    const visit = "appointments/[id]/";
    const call = "appointments/[id]/call/";
    const reads = () => db.$count(auditEvent);
    const before = await reads();

    const seen = JSON.stringify([
      await pageFor(token.doctorB, visit, id),
      await pageFor(token.doctorB, call, id),
    ]);
    expect(seen).toContain("Awaiting payment");
    expect(seen).toContain(errorText("en", "payment_required"));
    for (const hidden of ["ZQSYMPTOM", "ZQPAPER", "Patient C", submissionId]) {
      expect(seen, hidden).not.toContain(hidden);
    }
    expect(await open(token.doctorB, "patients/[id]/", patient)).toBe("not found");
    // Nothing clinical was read, so there is nothing for the audit to say.
    expect(await reads()).toBe(before);

    for (const path of [visit, call]) {
      expect(await open(token.patientB, path, id), path).toBe("not found");
      expect(await open(token.doctorA, path, id), path).toBe("not found");
      expect(await open(token.admin, path, id), path).toBe("to /admin");
    }
    expect(await open(token.patientB, "report/[id]/", submissionId)).toBe("not found");

    // The person who has to pay gets the page to do it on.
    expect(JSON.stringify(await pageFor(own, visit, id))).toContain(
      translator("en")("payTitle"),
    );

    // The same page shows it all once the visit is paid for.
    await payForVisit(patient, id);
    const paid = JSON.stringify(await pageFor(token.doctorB, visit, id));
    for (const shown of ["ZQSYMPTOM", "ZQPAPER", "Patient C"]) {
      expect(paid).toContain(shown);
    }
    // The list of files is on the page, and reading it opens none of them.
    const opened = eq(auditEvent.action, "file.viewed");
    expect(await db.$count(auditEvent, opened)).toBe(0);
  });
});

describe("a suspended doctor", () => {
  it("can no longer change a visit that was left open", async () => {
    const world = await aWorld();
    const { live } = world;
    await db
      .update(appointment)
      .set({ startsAt: new Date(Date.now() - 3 * 60 * 60 * 1000) })
      .where(eq(appointment.id, live.id));
    await decideDoctor(world.admin, world.doctorA, "suspended");
    const before = await state();
    for (const name of ["missed", "cancel"]) {
      const result = await action(world, world.token.doctorA, live.id, name);
      expect(result, name).toEqual({
        status: 403,
        text: JSON.stringify({ error: "doctor_not_approved" }),
      });
    }
    expect(await state()).toEqual(before);
    // The patient still can.
    expect((await action(world, world.token.patientA, live.id, "cancel")).status).toBe(
      200,
    );
  });
});

describe("a suspended doctor and clinical content", () => {
  it("can no longer read or write any of it", async () => {
    const world = await aWorld();
    const { live, past } = world;
    // Just started, so suspension leaves it confirmed and the call would be open.
    await db
      .update(appointment)
      .set({ startsAt: new Date(Date.now() - 60_000) })
      .where(eq(appointment.id, live.id));
    await decideDoctor(world.admin, world.doctorA, "suspended");
    const before = await state();
    const notApproved = { code: "doctor_not_approved" };
    const reads = {
      report: () => appointmentReport(world.doctorA, past.id),
      visit: () => auditVisitRead(world.doctorA, past.id),
      history: () => patientHistory(world.doctorA, world.patientA),
      list: () => doctorAppointments(world.doctorA),
    };
    for (const [name, read] of Object.entries(reads)) {
      await expect(read(), name).rejects.toMatchObject(notApproved);
    }
    const refused = {
      status: 403,
      text: JSON.stringify({ error: "doctor_not_approved" }),
    };
    const token = world.token.doctorA;
    const writes = {
      review: await action(world, token, past.id, "review", { version: 2 }),
      translate: await action(world, token, past.id, "translate"),
      finish: await action(world, token, past.id, "finish", { notes: "x" }),
      note: await action(world, token, past.id, "note", { notes: "x" }),
      prescription: await action(world, token, past.id, "prescription", {
        prescription: [{ medicine: "x", dose: "x", frequency: "x", duration: "x" }],
      }),
      callRead: await call(token, callRoute.GET, { id: live.id }, undefined, "GET"),
      callSend: await call(token, callRoute.POST, { id: live.id }, { kind: "join" }),
      file: await visitFile(token, live.id, world.fileA),
    };
    for (const [name, result] of Object.entries(writes)) {
      expect(result, name).toEqual(refused);
    }
    expect(await state()).toEqual(before);
  });
});

describe("a report that moves to another visit", () => {
  /** Doctor A reviews the live visit, it ends as given, and doctor B gets the report. */
  async function handedOn(world: World, ending: "missed" | "cancelled") {
    const { live } = world;
    const { version } = await appointmentReport(world.doctorA, live.id);
    await reviewReport(
      world.doctorA,
      live.id,
      { duration: "4 days" },
      { duration: "ZQFIRSTREASON" },
      version,
    );
    await db
      .update(appointment)
      .set({ status: ending })
      .where(eq(appointment.id, live.id));
    const slot = await aSlot(world.doctorB, 30);
    const { id } = await bookAppointment(world.patientA, {
      slotId: slot.id,
      submissionId: live.submissionId,
    });
    return id;
  }

  const duration = async (doctorId: string, id: string) =>
    (await appointmentReport(doctorId, id)).content.items.find(
      (item) => item.slot === "duration",
    )!;

  it("is closed to the doctor whose visit was missed", async () => {
    const world = await aWorld();
    const next = await handedOn(world, "missed");
    await reviewReport(
      world.doctorB,
      next,
      { duration: "ZQLATER" },
      { duration: "seen again" },
    );
    const { live, doctorA } = world;
    await expect(appointmentReport(doctorA, live.id)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(auditVisitRead(doctorA, live.id)).rejects.toMatchObject({
      code: "not_found",
    });
    session.token = world.token.doctorA;
    const page = (await import("@/app/appointments/[id]/page")).default;
    const view = async () => {
      const element = (await page({
        params: Promise.resolve({ id: live.id }),
        searchParams: Promise.resolve({}),
      })) as {
        type: (props: unknown) => unknown;
        props: unknown;
      };
      return JSON.stringify(element.type(element.props));
    };
    const shown = await view();
    expect(shown).toContain("missed");
    for (const hidden of ["ZQLATER", "ZQCONDITION", "ZQSYMPTOM", "Patient A"]) {
      expect(shown, hidden).not.toContain(hidden);
    }
    // Payment can no longer happen, so the page must not promise the report.
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    await db
      .update(appointment)
      .set({ paymentDue: true, paidAt: null })
      .where(eq(appointment.id, live.id));
    expect(await view()).toBe(shown);
    expect((await duration(world.doctorB, next)).value).toBe("ZQLATER");
  });

  it.each(["missed", "cancelled"] as const)(
    "flags nothing in the list for a %s visit",
    async (status) => {
      const world = await aWorld();
      await db.update(symptomSubmission).set({ redFlagRuleId: "chest_pain" });
      await db
        .update(appointment)
        .set({ status })
        .where(eq(appointment.doctorId, world.doctorA));
      const listed = await doctorAppointments(world.doctorA);
      expect(listed.map((row) => row.redFlag)).toEqual([null, null]);
    },
  );

  it("does not carry one doctor's reasons to the next", async () => {
    const world = await aWorld();
    const next = await handedOn(world, "cancelled");
    const inherited = await duration(world.doctorB, next);
    expect(inherited.value).toBe("4 days");
    expect(inherited.correction).toBeUndefined();

    // Kept in the record, and shown to the doctor who wrote it.
    await reviewReport(world.doctorB, next, {});
    await db
      .update(appointment)
      .set({ status: "cancelled" })
      .where(eq(appointment.id, next));
    const again = await aSlot(world.doctorA, 40);
    const { id } = await bookAppointment(world.patientA, {
      slotId: again.id,
      submissionId: world.live.submissionId,
    });
    expect((await duration(world.doctorA, id)).correction?.reason).toBe("ZQFIRSTREASON");
  });
});

/** Every page that needs a signed-in person, and the address it is returned to. */
const GUARDED_PAGES = [
  "admin/",
  "admin/appointments/",
  "admin/doctors/",
  "admin/patients/",
  "appointments/",
  "appointments/[id]/",
  "appointments/[id]/call/",
  "availability/",
  "dashboard/",
  "intake/",
  "patients/",
  "patients/[id]/",
  "profile/",
  "questions/",
  "records/",
  "report/[id]/",
];

/** Open to anyone by design: the doctors, and the way in. */
const PUBLIC_PAGES = [
  "",
  "doctors/",
  "doctors/[id]/",
  "join/",
  "register/",
  "signin/",
  "verify/",
];

describe("pages", () => {
  it("are all listed here, as guarded or as public", () => {
    const found = readdirSync("src/app", { recursive: true, encoding: "utf8" })
      .filter((file) => /(^|\/)page\.tsx$/.test(file))
      .map((file) => file.replace(/page\.tsx$/, ""));
    expect(found.sort()).toEqual([...GUARDED_PAGES, ...PUBLIC_PAGES].sort());
  });

  it("send a person who is not signed in to sign in, and back again afterwards", async () => {
    const { live } = await aWorld();
    for (const path of GUARDED_PAGES) {
      const address = `/${path.replace("[id]", live.id).replace(/\/$/, "")}`;
      expect(await open(null, path, live.id), path).toBe(
        `to /signin?next=${encodeURIComponent(address)}`,
      );
    }
    // The code page has nothing to ask of a person it does not know.
    expect(await open(null, "verify/")).toBe("to /signin");
  });

  it("refuse the wrong person and the wrong role", async () => {
    const world = await aWorld();
    const { token, live, past, patientA } = world;
    const HOME = { patientA: "to /", patientB: "to /", doctorA: "to /dashboard" };
    const cases: [string, keyof World["token"], string, string, string][] = [
      ...["admin/", "admin/doctors/", "admin/patients/", "admin/appointments/"].flatMap(
        (path) =>
          (["patientA", "doctorA"] as const).map(
            (who) => [path, who, "", HOME[who], path] as (typeof cases)[number],
          ),
      ),
      ["appointments/[id]/", "patientB", live.id, "not found", "visit"],
      ["appointments/[id]/", "doctorB", live.id, "not found", "visit"],
      ["appointments/[id]/", "admin", live.id, "to /admin", "visit"],
      ["appointments/[id]/call/", "patientB", live.id, "not found", "call"],
      ["appointments/[id]/call/", "doctorB", live.id, "not found", "call"],
      ["appointments/[id]/call/", "admin", live.id, "to /admin", "call"],
      ["report/[id]/", "patientB", past.submissionId, "not found", "report"],
      ["report/[id]/", "doctorA", past.submissionId, "to /dashboard", "report"],
      ["report/[id]/", "admin", past.submissionId, "to /admin", "report"],
      ["patients/[id]/", "doctorB", patientA, "not found", "history"],
      ["patients/[id]/", "patientB", patientA, "to /", "history"],
      ["patients/[id]/", "admin", patientA, "to /admin", "history"],
      ["records/", "doctorA", "", "to /dashboard", "records"],
      ["records/", "admin", "", "to /admin", "records"],
      ["dashboard/", "patientA", "", "to /", "dashboard"],
      ["dashboard/", "admin", "", "to /admin", "dashboard"],
      ["patients/", "patientA", "", "to /", "patients"],
      ["patients/", "admin", "", "to /admin", "patients"],
      ["availability/", "patientA", "", "to /", "availability"],
      ["availability/", "admin", "", "to /admin", "availability"],
      ["questions/", "patientA", "", "to /", "questions"],
      ["questions/", "admin", "", "to /admin", "questions"],
    ];
    for (const [path, who, id, expected] of cases) {
      expect(await open(token[who], path, id), `${who} ${path}`).toBe(expected);
    }
    // And each opens for the person it is for. The patient's visit page only has
    // something of its own to show when the visit carries a fee.
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    await db
      .update(appointment)
      .set({ paymentDue: true, paidAt: new Date() })
      .where(eq(appointment.id, live.id));
    expect(await open(token.patientA, "appointments/[id]/", live.id)).toBe("shown");
    expect(await open(token.doctorA, "appointments/[id]/", live.id)).toBe("shown");
    expect(await open(token.patientA, "report/[id]/", past.submissionId)).toBe("shown");
    expect(await open(token.doctorA, "patients/[id]/", patientA)).toBe("shown");
    expect(await open(token.doctorA, "dashboard/")).toBe("shown");
    expect(await open(token.doctorA, "patients/")).toBe("shown");
    for (const path of ["", "doctors/", "patients/", "appointments/"]) {
      expect(await open(token.admin, `admin/${path}`), path).toBe("shown");
    }
  });
});
