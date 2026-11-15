import { describe, expect, it } from "vitest";
import { archivePastSchedules, getCalendarDayStatus, getOptionalMedicationsForDate, getScheduledDosesForDate } from "../calendar-status";
import { activatePlan, deactivatePlan, getDeactivationCutoffPeriod, getFirstActivePeriodForToday } from "../mediplan-activity";
import type { Mediplan } from "../types";

const plan: Mediplan = {
  id: "plan",
  name: "Plan",
  importedAt: "2026-06-02",
  isActive: true,
  activationType: "manual",
  medications: [
    { name: "A", dose: "1", morning: true, noon: false, evening: false, night: false, instructions: "", reason: "", prescriber: "" },
    { name: "B", dose: "1", morning: false, noon: true, evening: false, night: false, instructions: "", reason: "", prescriber: "" },
  ],
};

const morning = "plan:0:Morning";
const noon = "plan:1:Noon";

describe("getCalendarDayStatus", () => {
  it("uses no-plan before the plan import date", () => {
    expect(getCalendarDayStatus(2026, 5, 1, [plan], {})).toBe("no-plan");
  });

  it("marks an incomplete scheduled day as missed", () => {
    expect(getCalendarDayStatus(2026, 5, 2, [plan], {
      "2026-06-02": { [morning]: "taken" },
    })).toBe("missed");
  });

  it("marks delays in one period orange", () => {
    expect(getCalendarDayStatus(2026, 5, 2, [plan], {
      "2026-06-02": { [morning]: "delayed", [noon]: "taken" },
    })).toBe("delayed");
  });

  it("marks delays in multiple periods red", () => {
    expect(getCalendarDayStatus(2026, 5, 2, [plan], {
      "2026-06-02": { [morning]: "delayed", [noon]: "delayed" },
    })).toBe("missed");
  });

  it("marks a fully taken day green", () => {
    expect(getCalendarDayStatus(2026, 5, 2, [plan], {
      "2026-06-02": { [morning]: "taken", [noon]: "taken" },
    })).toBe("complete");
  });

  it("uses historical activation windows instead of the current active flag", () => {
    const closedPlan: Mediplan = {
      ...plan,
      isActive: false,
      activeFrom: "2026-06-02",
      activeUntil: "2026-06-10",
      activationPeriods: [{ from: "2026-06-02", until: "2026-06-10" }],
    };

    expect(getScheduledDosesForDate("2026-06-09", [closedPlan])).toHaveLength(2);
    expect(getScheduledDosesForDate("2026-06-10", [closedPlan])).toHaveLength(0);
  });

  it("combines doses from overlapping replacement and supplemental plans", () => {
    const supplemental: Mediplan = {
      ...plan,
      id: "personal",
      name: "Personal plan",
      planKind: "supplemental",
    };

    const doses = getScheduledDosesForDate("2026-06-02", [{ ...plan, planKind: "replacement" }, supplemental]);
    expect(doses).toHaveLength(4);
    expect(new Set(doses.map((dose) => dose.mediplanId))).toEqual(new Set(["plan", "personal"]));
  });

  it("keeps past schedules unchanged after a medicine is added", () => {
    const history = archivePastSchedules([plan], {}, new Date(2026, 5, 4));
    const editedPlan: Mediplan = {
      ...plan,
      medications: [
        ...plan.medications,
        { name: "New", dose: "1", morning: true, noon: false, evening: false, night: false, instructions: "", reason: "", prescriber: "" },
      ],
    };

    expect(getScheduledDosesForDate("2026-06-03", [editedPlan], history)).toHaveLength(2);
    expect(getScheduledDosesForDate("2026-06-04", [editedPlan], history)).toHaveLength(3);
    expect(getCalendarDayStatus(2026, 5, 3, [editedPlan], {
      "2026-06-03": { [morning]: "taken", [noon]: "taken" },
    }, history)).toBe("complete");
  });

  it("does not overwrite an existing archived day", () => {
    const first = archivePastSchedules([plan], {}, new Date(2026, 5, 4));
    const withoutMedicines = { ...plan, medications: [] };
    const second = archivePastSchedules([withoutMedicines], first, new Date(2026, 5, 5));

    expect(second["2026-06-03"]).toHaveLength(2);
    expect(second["2026-06-04"]).toHaveLength(0);
  });

  it("skips already-passed periods on the day a plan is scanned midday while scheduling full days afterwards", () => {
    const times = { Morning: "07:30", Noon: "12:00", Evening: "18:30", Night: "22:00" };
    // Scanned at 14:15 on 2026-06-02 (past Morning 07:30+1h and Noon 12:00+1h)
    const afternoonNow = new Date(2026, 5, 2, 14, 15, 0);
    const windowInfo = getFirstActivePeriodForToday(times, afternoonNow);
    expect(windowInfo).toEqual({ startTomorrow: false, fromPeriod: "Evening" });

    const middayPlan: Mediplan = {
      id: "midday",
      name: "Midday Scanned Plan",
      importedAt: "2026-06-02",
      isActive: true,
      activationType: "auto",
      activeFrom: "2026-06-02",
      activationPeriods: [{ from: "2026-06-02", until: null, fromPeriod: windowInfo.fromPeriod }],
      medications: [
        { name: "MorningPill", dose: "1", morning: true, noon: false, evening: false, night: false, instructions: "", reason: "", prescriber: "" },
        { name: "NoonPill", dose: "1", morning: false, noon: true, evening: false, night: false, instructions: "", reason: "", prescriber: "" },
        { name: "EveningPill", dose: "1", morning: false, noon: false, evening: true, night: false, instructions: "", reason: "", prescriber: "" },
      ],
    };

    // On scan day (2026-06-02), MorningPill and NoonPill are skipped; only EveningPill is scheduled
    const todayDoses = getScheduledDosesForDate("2026-06-02", [middayPlan]);
    expect(todayDoses.map((d) => d.medication.name)).toEqual(["EveningPill"]);
    expect(getCalendarDayStatus(2026, 5, 2, [middayPlan], {
      "2026-06-02": { "midday:2:Evening": "taken" },
    })).toBe("complete");

    // Next day (2026-06-03), all 3 periods are scheduled
    const tomorrowDoses = getScheduledDosesForDate("2026-06-03", [middayPlan]);
    expect(tomorrowDoses.map((d) => d.medication.name)).toEqual(["MorningPill", "NoonPill", "EveningPill"]);
  });

  it("preserves already-taken morning doses from a plan deactivated midday while dropping its untaken later periods", () => {
    const oldPlan: Mediplan = {
      ...plan,
      id: "old",
      activeFrom: "2026-06-01",
      activationPeriods: [{ from: "2026-06-01", until: null }],
    };
    const todayDoseStates = { "old:0:Morning": "taken" as const };
    const cutoff = getDeactivationCutoffPeriod(oldPlan, todayDoseStates);
    expect(cutoff).toBe("Noon");

    const deactivated = deactivatePlan(oldPlan, "2026-06-02", cutoff);
    // On 2026-06-02, only the taken Morning dose remains in the schedule; the untaken Noon dose is dropped
    const dosesOnDeactivationDay = getScheduledDosesForDate("2026-06-02", [deactivated]);
    expect(dosesOnDeactivationDay.map((d) => d.id)).toEqual(["old:0:Morning"]);
    expect(getCalendarDayStatus(2026, 5, 2, [deactivated], { "2026-06-02": todayDoseStates })).toBe("complete");
  });

  it("re-opens the existing activation period cleanly when toggled off and on on the same day", () => {
    const initial: Mediplan = {
      ...plan,
      activeFrom: "2026-06-01",
      activationPeriods: [{ from: "2026-06-01", until: null }],
    };
    const off = deactivatePlan(initial, "2026-06-10");
    const backOn = activatePlan(off, "2026-06-10");
    expect(backOn.activeFrom).toBe("2026-06-01");
    expect(backOn.activationPeriods).toEqual([{ from: "2026-06-01", until: null }]);
  });

  it("never marks a day as missed when optional self-tracking items are not taken", () => {
    const ownPlan: Mediplan = {
      id: "own-1",
      name: "Eigenes Tracking",
      importedAt: "2026-06-01",
      isActive: true,
      activationType: "manual",
      planKind: "supplemental",
      chmed: {
        author: 2,
        documentCreatedAt: "2026-06-01T10:00:00Z",
        patient: { fName: "Max", lName: "Muster", bdt: "1990-01-01", gender: 1, lng: "de", ids: [{ type: 2, val: "p-1" }] },
      },
      medications: [
        {
          name: "Ibuprofen",
          dose: "400 mg",
          morning: false,
          noon: false,
          evening: false,
          night: false,
          instructions: "",
          reason: "Kopfschmerzen",
          prescriber: "Privatperson",
          trackingMode: "optional",
          includeInCabinet: true,
        },
      ],
    };

    expect(getScheduledDosesForDate("2026-06-02", [ownPlan])).toHaveLength(0);
    expect(getCalendarDayStatus(2026, 5, 2, [ownPlan], {})).toBe("no-plan");
    expect(getCalendarDayStatus(2026, 5, 2, [plan, ownPlan], {
      "2026-06-02": { [morning]: "taken", [noon]: "taken" },
    })).toBe("complete");

    const optionalEntries = getOptionalMedicationsForDate("2026-06-02", [ownPlan]);
    expect(optionalEntries).toHaveLength(1);
    expect(optionalEntries[0].medication.name).toBe("Ibuprofen");
    expect(optionalEntries[0].isOwnPlan).toBe(true);
  });
});
