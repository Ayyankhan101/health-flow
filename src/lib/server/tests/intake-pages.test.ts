/** Where the patient's answers go: which visit the pages choose, and what they open. */
import { eq } from "drizzle-orm";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { auditEvent, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { translator } from "@/i18n/app";
import { login } from "../accounts";
import { attachReport, bookAppointment, cancelAppointment } from "../appointments";
import { grantConsent } from "../consent";
import { answerFollowUp, startIntake } from "../intake";
import { saveReport } from "../reports";
import { PASSWORD, aPatient, aSlot, anApprovedDoctor } from "./fixtures";

const session = vi.hoisted(() => ({ token: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      session.token && !name.includes("locale") ? { value: session.token } : undefined,
    set: () => {},
    delete: () => {},
  }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

const t = translator("en");
const COMPLETE =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

let patientId: string;

beforeEach(async () => {
  await resetDatabase();
  patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  const [account] = await db
    .select()
    .from(userAccount)
    .where(eq(userAccount.id, patientId));
  session.token = (
    await login({ identifier: account!.email!, password: PASSWORD })
  ).token;
});

/** A confirmed visit without answers. */
async function aVisit(hours: number, specialty = "General Physician") {
  const doctorId = await anApprovedDoctor({
    fullName: `Dr in ${hours} hours`,
    specialty,
  });
  const { id } = await bookAppointment(patientId, {
    slotId: (await aSlot(doctorId, hours)).id,
  });
  return id;
}

const begin = async (specialty?: string, description = "I have a cough") =>
  (await startIntake(patientId, { description, locale: "en", specialty })).submissionId;

async function aSavedReport() {
  const id = await begin("General Physician", COMPLETE);
  let open = true;
  while (open) {
    open = (await answerFollowUp(patientId, id, { skip: true })).status !== "ready";
  }
  await saveReport(patientId, id, {});
  return id;
}

/** The page as the patient sees it, or the address it sends them to. */
async function open(work: Promise<ReactElement>): Promise<string> {
  try {
    return renderToStaticMarkup(await work);
  } catch (error) {
    const digest = (error as { digest?: string }).digest;
    if (digest?.startsWith("NEXT_REDIRECT")) return digest.split(";")[2]!;
    throw error;
  }
}
const intakePage = async (query: { appointment?: string } = {}) =>
  open(
    (await import("@/app/intake/page")).default({ searchParams: Promise.resolve(query) }),
  );
const reportPage = async (
  id: string,
  query: { appointment?: string; refused?: string } = {},
) =>
  open(
    (await import("@/app/report/[id]/page")).default({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve(query),
    }),
  );

describe("the intake page opened without a visit in its address", () => {
  it("is for the soonest visit, and says so with a way out", async () => {
    await aVisit(48);
    await aVisit(24);
    const html = await intakePage();
    expect(html).toContain("Dr in 24 hours");
    expect(html).not.toContain("Dr in 48 hours");
    expect(html).toContain(t("somethingElse"));
    expect(await intakePage({ appointment: "none" })).not.toContain("Dr in 24 hours");
  });

  it("sends an open draft only to a doctor of the field it was answered for", async () => {
    await aVisit(24, "Dentist");
    await begin("Dermatologist");
    expect(await intakePage()).not.toContain("Dr in 24 hours");
    await aVisit(48, "Dermatologist");
    expect(await intakePage()).toContain("Dr in 48 hours");
  });

  it("offers the answers saved earlier only to a visit of the same field", async () => {
    await aSavedReport();
    const dentist = await aVisit(24, "Dentist");
    expect(await intakePage()).not.toContain(t("sendSavedAnswers"));
    // The patient came from that visit, so it is theirs to decide.
    expect(await intakePage({ appointment: dentist })).toContain(t("sendSavedAnswers"));
    await aVisit(12);
    expect(await intakePage()).toContain(t("sendSavedAnswers"));
    expect(await intakePage({ appointment: "none" })).not.toContain(
      t("sendSavedAnswers"),
    );
  });
});

describe("the intake page opened from a visit", () => {
  it("keeps to that visit, also when another one is sooner", async () => {
    await aVisit(24);
    const later = await aVisit(48);
    const html = await intakePage({ appointment: later });
    expect(html).toContain("Dr in 48 hours");
    expect(html).not.toContain(t("somethingElse"));
  });

  it("goes back to the appointments when that visit takes no answers", async () => {
    const id = await aVisit(24);
    await attachReport(patientId, id, await aSavedReport());
    expect(await intakePage({ appointment: id })).toBe("/appointments");
  });

  it("still shows an open draft, to be saved without that visit", async () => {
    const id = await aVisit(24);
    await attachReport(patientId, id, await aSavedReport());
    await begin();
    const html = await intakePage({ appointment: id });
    expect(html).toContain(t("questionsTitle"));
    expect(html).not.toContain("Dr in 24 hours");
    expect(html).toContain(t("err_appointment_has_report"));
  });
});

describe("the page of a summary", () => {
  const reads = async () =>
    (await db.select().from(auditEvent)).filter(
      (event) => event.action === "report.viewed",
    );

  it("opens the intake until the patient has approved it, and records no reading", async () => {
    const visit = await aVisit(24);
    for (const words of ["I have a cough", COMPLETE]) {
      const id = await begin(undefined, words);
      expect(await reportPage(id)).toBe("/intake");
      expect(await reportPage(id, { appointment: visit })).toBe(
        `/intake?appointment=${visit}`,
      );
    }
    expect(await reads()).toEqual([]);
  });

  it("offers a saved one to the visit that waits for it, unless the patient said no", async () => {
    const id = await aSavedReport();
    await aVisit(24);
    expect(await reportPage(id)).toContain("Send to Dr in 24 hours</button>");
    // A line can be corrected without sending it to the doctor that the page chose.
    expect(await reportPage(id)).toContain(
      `href="/report/${id}?appointment=none">${t("somethingElse")}`,
    );
    const alone = await reportPage(id, { appointment: "none" });
    expect(alone).not.toContain("Dr in 24 hours");
    expect(alone).toContain(t("submitted"));
    expect(alone).toContain(t("findDoctorWithReport"));
    expect(await reads()).toHaveLength(3);
  });

  it("says why a visit did not take it, in our words only", async () => {
    const id = await aSavedReport();
    const visit = await aVisit(24);
    const refused = (code: string) =>
      reportPage(id, { appointment: visit, refused: code });
    expect(await refused("not_confirmed")).toContain(t("err_not_confirmed"));
    // The visit itself says more than the address does.
    const gone = await aVisit(48);
    await cancelAppointment({ id: patientId, role: "patient" }, gone);
    const html = await reportPage(id, { appointment: gone });
    expect(html).toContain(t("err_not_confirmed"));
    expect(html).not.toContain(t("err_too_late_to_add_report"));
    const other = await refused("<b>made up</b>");
    expect(other).toContain(t("err_server_error"));
    expect(other).not.toContain("made up");
    // Once a doctor has it, an old address must not say that it failed.
    await attachReport(patientId, visit, id);
    expect(await refused("not_confirmed")).not.toContain(t("err_not_confirmed"));
  });
});

describe("a patient who has to sign in first", () => {
  it("comes back to the intake of that visit, or to the summary", async () => {
    const visit = await aVisit(24);
    const id = await aSavedReport();
    session.token = null;
    const back = (path: string) => `/signin?next=${encodeURIComponent(path)}`;
    expect(await intakePage()).toBe(back("/intake"));
    expect(await intakePage({ appointment: visit })).toBe(
      back(`/intake?appointment=${visit}`),
    );
    expect(await intakePage({ appointment: "made up" })).toBe(back("/intake"));
    expect(await reportPage(id)).toBe(back(`/report/${id}`));
  });
});

describe("the appointments page after sending", () => {
  it("says to whom the answers went, only when that visit has them", async () => {
    const visit = await aVisit(24);
    const page = (await import("@/app/appointments/page")).default;
    const shown = async (sent: string) => {
      const list = (await page({ searchParams: Promise.resolve({ sent }) })) as {
        type: (props: unknown) => Promise<ReactElement>;
        props: unknown;
      };
      return renderToStaticMarkup(await list.type(list.props));
    };
    const message = t("answersSentTo").replace("{doctor}", "Dr in 24 hours");
    expect(await shown(visit)).not.toContain(message);
    await attachReport(patientId, visit, await aSavedReport());
    expect(await shown(visit)).toContain(message);
    expect(await shown("someone-else")).not.toContain(message);
  });
});
