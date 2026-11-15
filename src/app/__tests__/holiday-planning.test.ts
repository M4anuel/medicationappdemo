import { describe, expect, it } from "vitest";
import { calculateHolidayItems } from "../holiday-planning";
import type { Mediplan } from "../types";

const plan: Mediplan = {
  id: "trip-plan",
  name: "Trip plan",
  importedAt: "2026-06-01",
  isActive: true,
  activationType: "auto",
  activeFrom: "2026-06-01",
  activeUntil: null,
  activationPeriods: [{ from: "2026-06-01", until: null }],
  planKind: "replacement",
  medications: [
    { name: "Twice daily", dose: "1 tablet", morning: true, noon: false, evening: true, night: false, instructions: "", reason: "", prescriber: "" },
    { name: "No fixed schedule", dose: "As directed", morning: false, noon: false, evening: false, night: false, instructions: "", reason: "", prescriber: "" },
  ],
};

describe("calculateHolidayItems", () => {
  it("counts scheduled administrations for travel and buffer days", () => {
    const items = calculateHolidayItems([plan], "2026-06-10", "2026-06-12", 2);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ medicationName: "Twice daily", administrations: 10, packed: false });
  });

  it("returns no items for an invalid date range", () => {
    expect(calculateHolidayItems([plan], "2026-06-12", "2026-06-10", 2)).toEqual([]);
  });

  it("respects a plan ending during the trip", () => {
    const endingPlan = { ...plan, activeUntil: "2026-06-12", activationPeriods: [{ from: "2026-06-01", until: "2026-06-12" }] };
    const items = calculateHolidayItems([endingPlan], "2026-06-10", "2026-06-14", 0);
    expect(items[0].administrations).toBe(4);
  });
});
