import { describe, expect, it } from "vitest";
import { intakeTemplateFor } from "@/packages/clinical-protocol";
import { bookedAppointment, visitForAnswers, whyClosed } from "../visit-for-answers";

const visit = (id: string, day: number, specialty: string, canAddReport = true) => ({
  id,
  startsAt: new Date(Date.UTC(2027, 0, day)),
  specialty,
  canAddReport,
});
const skin = intakeTemplateFor("Dermatologist").id;

describe("which visit the answers are for, when the address names none", () => {
  it("is the soonest one that still takes answers", () => {
    const visits = [
      visit("late", 9, "Dentist"),
      visit("soon", 4, "Dermatologist"),
      visit("too-close", 2, "Dentist", false),
    ];
    expect(visitForAnswers(visits, null)?.id).toBe("soon");
    expect(visitForAnswers(visits.slice(2), null)).toBeNull();
    expect(visitForAnswers([], null)).toBeNull();
  });

  it("is only one in the field that the questions were for", () => {
    const visits = [
      visit("teeth", 4, "Dentist"),
      visit("skin-late", 9, "Dermatologist"),
      visit("skin-soon", 6, "Dermatologist"),
    ];
    expect(visitForAnswers(visits, skin)?.id).toBe("skin-soon");
    expect(visitForAnswers(visits.slice(0, 1), skin)).toBeNull();
  });
});

describe("a visit named in the address", () => {
  it("has a reason when it takes no answers", () => {
    const confirmed = { status: "confirmed", submissionId: null };
    expect(whyClosed(confirmed)).toBe("too_late_to_add_report");
    expect(whyClosed({ ...confirmed, submissionId: "s" })).toBe("appointment_has_report");
    expect(whyClosed({ ...confirmed, status: "cancelled" })).toBe("not_confirmed");
    expect(whyClosed(undefined)).toBe("not_found");
  });

  it("names the field as the questions do, also for a doctor with an older name of it", () => {
    const old = {
      ...visit("heart", 4, "Cardiology"),
      doctorName: "Dr. Bilal",
      payBy: null,
      lapsed: false,
    };
    expect(bookedAppointment(old, false, "en").specialty).toBe("Cardiologist");
  });
});
