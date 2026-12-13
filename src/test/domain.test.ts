import { describe, expect, it } from "vitest";

import {
  canOwnerCancel,
  isDuplicateError,
  isOpenAt,
  STATUS_LABELS,
  vaccinationState,
  worstVaccinationState,
} from "@/lib/domain";

describe("vaccination badge", () => {
  const today = "2026-12-13";
  it("is Overdue once the due date has passed", () => {
    expect(vaccinationState("2026-12-12", today)).toBe("overdue");
  });
  it("is Due soon from today up to 30 days ahead", () => {
    expect(vaccinationState("2026-12-13", today)).toBe("due_soon");
    expect(vaccinationState("2027-01-12", today)).toBe("due_soon");
  });
  it("shows no warning further ahead or without a due date", () => {
    expect(vaccinationState("2027-01-13", today)).toBe("up_to_date");
    expect(vaccinationState(null, today)).toBe("none");
  });
  it("reports the most urgent record for a pet", () => {
    expect(worstVaccinationState(["2027-06-01", "2026-12-20", "2026-11-01"], today)).toBe("overdue");
    expect(worstVaccinationState(["2027-06-01", "2026-12-20"], today)).toBe("due_soon");
  });
});

describe("date and time filter", () => {
  const hours = { open_days: [1, 2, 3, 4, 5, 6], open_time: "08:30:00", close_time: "17:30:00" };
  it("matches a business open on that day and time", () => {
    expect(isOpenAt(hours, "2026-12-14", "09:00")).toBe(true); // Monday
  });
  it("hides a business closed on that day", () => {
    expect(isOpenAt(hours, "2026-12-13", "09:00")).toBe(false); // Sunday
  });
  it("hides a business closed at that time", () => {
    expect(isOpenAt(hours, "2026-12-14", "08:00")).toBe(false);
    expect(isOpenAt(hours, "2026-12-14", "17:30")).toBe(false);
  });
  it("ignores an empty date or time", () => {
    expect(isOpenAt(hours, "", "")).toBe(true);
    expect(isOpenAt(hours, "", "12:00")).toBe(true);
  });
});

describe("requests", () => {
  it("names the five statuses", () => {
    expect(Object.values(STATUS_LABELS)).toEqual([
      "Requested",
      "Confirmed",
      "Completed",
      "Cancelled",
      "No-show",
    ]);
  });
  it("lets an owner cancel only open requests", () => {
    expect(canOwnerCancel("requested")).toBe(true);
    expect(canOwnerCancel("confirmed")).toBe(true);
    expect(canOwnerCancel("completed")).toBe(false);
    expect(canOwnerCancel("no_show")).toBe(false);
  });
  it("recognises a duplicate submission", () => {
    expect(isDuplicateError({ code: "23505" })).toBe(true);
    expect(isDuplicateError({ code: "42501" })).toBe(false);
  });
});
