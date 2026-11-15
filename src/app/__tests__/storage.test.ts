import { describe, it, expect, beforeEach } from "vitest";
import StorageService from "../storage-service";
import { initialMediplans, meds } from "../data";
import type { Mediplan } from "../types";

// Simple localStorage polyfill for environments that don't provide it.
if (typeof globalThis.localStorage === "undefined") {
  // minimal in-memory store
  (globalThis as any).localStorage = (() => {
    let store: Record<string, string> = {};
    return {
      getItem(key: string) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
      setItem(key: string, value: string) { store[key] = String(value); },
      removeItem(key: string) { delete store[key]; },
      clear() { store = {}; },
    };
  })();
}

let svc: StorageService;

beforeEach(async () => {
  // reset environment and create fresh service
  localStorage.clear();
  svc = new StorageService();
});

describe("StorageService (localStorage fallback)", () => {
  it("loads an empty mediplan list when none exist", async () => {
    const all = await svc.getAll();
    expect(all).toHaveLength(0);
  });

  it("saves and loads mediplans", async () => {
    const testMp = {
      id: "test-mp",
      name: "Test Plan",
      importedAt: "2026-01-01",
      isActive: true,
      activationType: "manual",
      medications: [],
    };
    await svc.saveAll([testMp as any]);
    const all = await svc.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe("test-mp");
  });

  it("adds a mediplan", async () => {
    await svc.clear();
    await svc.add(initialMediplans[0] as any);
    const all = await svc.getAll();
    expect(all[0].id).toBe(initialMediplans[0].id);
  });

  it("persists dose history, schedule history, holiday plans, and language", () => {
    svc.saveDoseHistory({ "2026-10-21": { "mp1:0:Morning": "taken" } });
    expect(svc.getDoseHistory()).toEqual({ "2026-10-21": { "mp1:0:Morning": "taken" } });

    svc.saveScheduleHistory({ "2026-10-20": [] });
    expect(svc.getScheduleHistory()).toEqual({ "2026-10-20": [] });

    svc.saveLanguage("fr");
    expect(svc.getLanguage()).toBe("fr");

    svc.saveHolidayPlans([
      {
        id: "h1",
        name: "Sommerurlaub",
        startDate: "2026-07-01",
        endDate: "2026-07-07",
        bufferDays: 2,
        items: [],
      },
    ]);
    expect(svc.getHolidayPlans()).toHaveLength(1);
    expect(svc.getHolidayPlans()[0].name).toBe("Sommerurlaub");
  });

  it("synchronizes new daily mediplan medications into the virtual cabinet while skipping non-daily ones", () => {
    const planWithNewMeds: Mediplan = {
      id: "mp-custom",
      name: "Custom Plan",
      importedAt: "2026-10-21",
      isActive: true,
      activationType: "manual",
      medications: [
        {
          name: "Lisinopril",
          dose: "10 mg",
          morning: true,
          noon: false,
          evening: true,
          night: false,
          instructions: "Mit Wasser",
          reason: "Blutdruck",
          prescriber: "Dr. Example",
          chmed: { id: "Lisinopril", idType: 1, autoMed: false, unit: "Stk", amount: 1 },
        },
        {
          name: "Annual Infusion",
          dose: "5 mg i.v.",
          morning: false,
          noon: false,
          evening: false,
          night: false,
          instructions: "Einmal jährlich",
          reason: "Prophylaxe",
          prescriber: "Dr. Example",
        },
      ],
    };

    const synced = svc.syncCabinet(meds, [planWithNewMeds]);
    const lisinopril = synced.find((m) => m.name === "Lisinopril");
    const annualInfusion = synced.find((m) => m.name === "Annual Infusion");

    expect(lisinopril).toBeDefined();
    expect(lisinopril?.times).toEqual(["Morning", "Evening"]);
    expect(lisinopril?.daily).toBe(2);
    expect(lisinopril?.stock).toBe(0);
    expect(annualInfusion).toBeUndefined();
  });

  it("includes optional self-tracking items in the cabinet only when includeInCabinet is enabled, and removes them when toggled off", () => {
    const ownPlan: Mediplan = {
      id: "own-test",
      name: "Eigenes Tracking",
      importedAt: "2026-10-21",
      isActive: true,
      activationType: "manual",
      planKind: "supplemental",
      chmed: {
        author: 2,
        documentCreatedAt: "2026-10-21T10:00:00Z",
        patient: { fName: "Max", lName: "Muster", bdt: "1990-01-01", gender: 1, lng: "de", ids: [{ type: 2, val: "p-1" }] },
      },
      medications: [
        {
          name: "Melatonin",
          dose: "2 mg",
          morning: false,
          noon: false,
          evening: false,
          night: false,
          instructions: "Bei Bedarf",
          reason: "Schlaf",
          prescriber: "Privatperson",
          trackingMode: "optional",
          includeInCabinet: true,
        },
        {
          name: "Cannabis",
          dose: "1 Einnahme",
          morning: false,
          noon: false,
          evening: false,
          night: false,
          instructions: "",
          reason: "Tracking",
          prescriber: "Privatperson",
          trackingMode: "optional",
          includeInCabinet: false,
        },
      ],
    };

    const withCabinetItem = svc.syncCabinet(meds, [ownPlan]);
    expect(withCabinetItem.find((m) => m.name === "Melatonin")).toBeDefined();
    expect(withCabinetItem.find((m) => m.name === "Cannabis")).toBeUndefined();

    // Toggling Melatonin includeInCabinet off removes it from the cabinet
    const toggledOffPlan: Mediplan = {
      ...ownPlan,
      medications: ownPlan.medications.map((m) => m.name === "Melatonin" ? { ...m, includeInCabinet: false } : m),
    };
    const afterToggleOff = svc.syncCabinet(withCabinetItem, [toggledOffPlan]);
    expect(afterToggleOff.find((m) => m.name === "Melatonin")).toBeUndefined();

    // Also persists ad-hoc multiple-per-day logs
    svc.saveAdHocHistory({
      "2026-10-21": [
        { id: "adhoc-1", mediplanId: "own-test", mediplanName: "Eigenes Tracking", medicationName: "Cannabis", dose: "1 Einnahme", time: "18:15", createdAt: "2026-10-21T18:15:00Z" },
        { id: "adhoc-2", mediplanId: "own-test", mediplanName: "Eigenes Tracking", medicationName: "Cannabis", dose: "1 Einnahme", time: "21:40", createdAt: "2026-10-21T21:40:00Z" },
      ],
    });
    expect(svc.getAdHocHistory()["2026-10-21"]).toHaveLength(2);
  });
});
