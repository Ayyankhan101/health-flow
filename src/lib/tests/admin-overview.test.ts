import { expect, it } from "vitest";
import { noVisits, visitBars } from "../admin-overview";
import { addClinicDays } from "../time";

const visits = (days: number) =>
  Array.from({ length: days }, (_, index) => ({
    day: addClinicDays("2026-12-05", index),
    ...noVisits(),
    completed: 1,
  }));

it("names seven days by weekday, so that the names fit beside each other on a phone", () => {
  expect(visitBars(visits(7)).map((bar) => bar.short)).toEqual(
    "Sat Sun Mon Tue Wed Thu Fri".split(" "),
  );
});

it("names more days by date, and adds twelve weeks up week by week", () => {
  expect(visitBars(visits(28))[7]).toMatchObject({ day: "2026-12-12", short: "12 Dec" });
  const weeks = visitBars(visits(84));
  expect(weeks).toHaveLength(12);
  expect(weeks[1]).toMatchObject({
    day: null,
    short: "12 Dec",
    name: "12 Dec to 18 Dec",
    counts: { completed: 7 },
  });
});
