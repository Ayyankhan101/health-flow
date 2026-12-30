import { describe, expect, it } from "vitest";
import { intakeTemplateFor } from "@/packages/clinical-protocol";
import { visitForAnswers } from "../visit-for-answers";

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
