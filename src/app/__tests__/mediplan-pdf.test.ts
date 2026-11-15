import { describe, expect, it } from "vitest";
import { CHMED23A_PREFIX, decodeChmed23a, parseMediplanQrPayload } from "../chmed23a";
import { initialMediplans } from "../data";
import { createMediplanQrPayload } from "../mediplan-pdf";

describe("CHMED23A QR payload", () => {
  it("creates a compressed ChTransmissionFormat document that round-trips", () => {
    const plan = initialMediplans[0];
    const payload = createMediplanQrPayload(plan);
    const decoded = decodeChmed23a(payload);

    expect(payload.startsWith(CHMED23A_PREFIX)).toBe(true);
    expect(decoded).toMatchObject({ medType: 1, auth: 2, id: plan.id });
    expect(decoded.patient).toMatchObject({ fName: "Doris", lName: "Muster", lng: "de" });
    expect(decoded.patient.ids).toHaveLength(1);
    expect(decoded.meds).toHaveLength(plan.medications.length);
    expect(decoded.meds[0]).toMatchObject({
      id: "Bisoprolol",
      idType: 1,
      autoMed: false,
      pos: [{ po: { t: 1, ds: [0.5, 0, 0, 0] }, unit: "Stk" }],
    });
    expect(decoded.meds[4].pos[0].po).toMatchObject({ t: 2 });
  });

  it("parses a CHMED23A QR payload back into a complete Mediplan with all metadata", () => {
    const source = {
      ...initialMediplans[0],
      chmed: {
        ...initialMediplans[0].chmed!,
        author: 1 as const,
        healthcarePerson: { fName: "Mara", lName: "Klein", gln: "7601000234567" },
        healthcareOrganization: { name: "Praxis Bern", street: "Marktgasse 1", zip: "3011", city: "Bern" },
        remark: "Bitte zur Kontrolle mitbringen",
      },
    };
    const payload = createMediplanQrPayload(source);
    const parsed = parseMediplanQrPayload(payload, "2026-10-21");

    expect(parsed.importedAt).toBe("2026-10-21");
    expect(parsed.activeFrom).toBe("2026-10-21");
    expect(parsed.name).toContain("Mara Klein");
    expect(parsed.chmed?.patient.fName).toBe("Doris");
    expect(parsed.chmed?.patient.lName).toBe("Muster");
    expect(parsed.chmed?.healthcareOrganization?.name).toBe("Praxis Bern");
    expect(parsed.chmed?.remark).toBe("Bitte zur Kontrolle mitbringen");
    expect(parsed.medications).toHaveLength(5);
    expect(parsed.medications[0]).toMatchObject({
      name: "Bisoprolol",
      dose: "½ Stk",
      morning: true,
      noon: false,
      evening: false,
      night: false,
      reason: "Herzrhythmusstabilisierung",
      prescriber: "Dr. Mara Klein",
    });
    expect(parsed.medications[0].chmed?.relativeToMeal).toBe(1);
    expect(parsed.medications[4]).toMatchObject({
      morning: false,
      noon: false,
      evening: false,
      night: false,
    });
  });

  it("rejects plans without required interoperability metadata", () => {
    const incomplete = { ...initialMediplans[0], chmed: undefined };
    expect(() => createMediplanQrPayload(incomplete)).toThrow(/patient identifier/i);
  });

  it("rejects unrecognized QR payloads", () => {
    expect(() => parseMediplanQrPayload("https://example.com")).toThrow(/Unrecognized eMediplan QR code/i);
  });
});
