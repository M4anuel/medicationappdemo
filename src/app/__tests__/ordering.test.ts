import { beforeEach, describe, expect, it } from "vitest";
import { buildOrderEmail, derivePatientProfiles, effectiveOrderStatus, hasRecentDuplicateOrder, orderItemsByPatient, patientProfileId } from "../ordering";
import { initialMediplans } from "../data";
import type { MedicationOrder, PatientProfile, Practice } from "../types";

if (typeof globalThis.localStorage === "undefined") {
  let store: Record<string, string> = {};
  (globalThis as any).localStorage = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = String(value); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
}

beforeEach(() => localStorage.clear());

describe("medication ordering", () => {
  it("groups selected medicines by CHMED patient identity", () => {
    const profileId = patientProfileId(initialMediplans[0]);
    const groups = orderItemsByPatient(initialMediplans, ["Bisoprolol", "Vitamin D3"]);
    expect(groups.get(profileId)?.map((item) => item.medicineName)).toEqual(["Bisoprolol", "Vitamin D3"]);
    expect(derivePatientProfiles(initialMediplans)[0]).toMatchObject({ firstName: "Doris", birthDate: "1950-03-23" });
  });

  it("builds a localized encoded email with only the selected patient", () => {
    const practice: Practice = { id: "p1", name: "Praxis", email: "orders@example.test", city: "Bern", phone: "1", language: "de", location: { address: "Testweg 1", postalCode: "3000", city: "Bern", country: "CH", latitude: 46.9, longitude: 7.4 } };
    const profile: PatientProfile = { id: "person-a", firstName: "Doris", lastName: "Muster", birthDate: "1950-03-23", phone: "+41 79 1", source: "manual", practicePatientNumbers: { p1: "A-42" } };
    const uri = buildOrderEmail(practice, profile, [{ medicineName: "Bisoprolol", dose: "1/2 Tablette", quantity: 1, packageSize: "large" }], "de");
    expect(decodeURIComponent(uri)).toContain("Patientennummer: A-42");
    expect(decodeURIComponent(uri)).toContain("Bisoprolol");
    expect(decodeURIComponent(uri)).not.toContain("1/2 Tablette");
    expect(decodeURIComponent(uri)).toContain("gross");
  });

  it("warns for open duplicates and expires them after two weeks", () => {
    const item = { medicineName: "A", dose: "1", quantity: 1, packageSize: "large" as const };
    const order: MedicationOrder = { id: "o1", patientProfileId: "p1", patientName: "Doris Muster", practiceId: "practice", practiceName: "Praxis", items: [item], createdAt: "2026-01-01T00:00:00Z", submittedAt: "2026-01-01T00:00:00Z", expiresAt: "2026-01-15T00:00:00Z", status: "submitted" };
    expect(hasRecentDuplicateOrder([order], "p1", [item], new Date("2026-01-10"))).toBe(true);
    expect(effectiveOrderStatus(order, new Date("2026-01-16"))).toBe("expired");
    expect(hasRecentDuplicateOrder([order], "p1", [item], new Date("2026-01-16"))).toBe(false);
  });
});
