import { gzip, ungzip } from "pako";
import type { ChmedDocumentData, ChmedMedicamentData, Mediplan, MediplanMed } from "./types";

export const CHMED23A_PREFIX = "CHMED23A.";
export const CHMED16A1_PREFIX = "CHMED16A1.";

type ChmedPosologyDetail =
  | { t: 1; ds: [number, number, number, number] }
  | { t: 2; text: string };

export interface Chmed23aDocument {
  patient: ChmedDocumentData["patient"];
  meds: Array<{
    id: string;
    idType: 1 | 2 | 3 | 4;
    autoMed: boolean;
    pos: Array<{
      po: ChmedPosologyDetail;
      unit: string;
      dtFrom?: string;
      dtTo?: string;
      inRes?: boolean;
      relMeal?: number;
      roa?: string;
      moa?: string;
      appInstr?: string;
    }>;
    rsn?: string;
    prscbBy?: string;
  }>;
  medType: 1;
  auth: 1 | 2;
  dt: string;
  id: string;
  rmk?: string;
  hcPerson?: ChmedDocumentData["healthcarePerson"];
  hcOrg?: ChmedDocumentData["healthcareOrganization"];
}

function assertChmedData(plan: Mediplan): asserts plan is Mediplan & {
  chmed: ChmedDocumentData;
  medications: Array<MediplanMed & { chmed: NonNullable<MediplanMed["chmed"]> }>;
} {
  if (!plan.chmed?.patient?.ids?.length) throw new Error("CHMED23A requires a patient identifier.");
  if (plan.chmed.author === 1 && (!plan.chmed.healthcarePerson || !plan.chmed.healthcareOrganization)) {
    throw new Error("CHMED23A healthcare-authored documents require a person and organization.");
  }
  for (const medication of plan.medications) {
    if (!medication.chmed?.id || !medication.chmed.unit || medication.chmed.amount <= 0) {
      throw new Error(`CHMED23A data is incomplete for ${medication.name}.`);
    }
  }
}

function toPosology(medication: MediplanMed) {
  const { chmed } = medication;
  const segments = [medication.morning, medication.noon, medication.evening, medication.night];
  const hasDailySchedule = segments.some(Boolean);
  const po: ChmedPosologyDetail = hasDailySchedule
    ? { t: 1, ds: segments.map((enabled) => enabled ? chmed.amount : 0) as [number, number, number, number] }
    : { t: 2, text: medication.instructions || medication.dose };

  return {
    po,
    unit: chmed.unit,
    ...(chmed.dtFrom ? { dtFrom: chmed.dtFrom } : {}),
    ...(chmed.dtTo ? { dtTo: chmed.dtTo } : {}),
    ...(chmed.inReserve ? { inRes: true } : {}),
    ...(chmed.relativeToMeal ? { relMeal: chmed.relativeToMeal } : {}),
    ...(chmed.routeOfAdministration ? { roa: chmed.routeOfAdministration } : {}),
    ...(chmed.methodOfAdministration ? { moa: chmed.methodOfAdministration } : {}),
    ...(hasDailySchedule && medication.instructions ? { appInstr: medication.instructions } : {}),
  };
}

export function createChmed23aDocument(plan: Mediplan): Chmed23aDocument {
  assertChmedData(plan);
  const metadata = plan.chmed;
  return {
    patient: metadata.patient,
    meds: plan.medications.map((medication) => ({
      id: medication.chmed.id,
      idType: medication.chmed.idType,
      autoMed: medication.chmed.autoMed,
      pos: [toPosology(medication)],
      ...(medication.reason ? { rsn: medication.reason } : {}),
      ...(medication.prescriber ? { prscbBy: medication.prescriber } : {}),
    })),
    medType: 1,
    auth: metadata.author,
    dt: metadata.documentCreatedAt,
    id: plan.id,
    ...(metadata.remark ? { rmk: metadata.remark } : {}),
    ...(metadata.author === 1 ? { hcPerson: metadata.healthcarePerson, hcOrg: metadata.healthcareOrganization } : {}),
  };
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value.trim());
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function encodeChmed23a(plan: Mediplan) {
  const json = JSON.stringify(createChmed23aDocument(plan));
  return CHMED23A_PREFIX + bytesToBase64(gzip(new TextEncoder().encode(json)));
}

export function decodeChmed23a(payload: string): Chmed23aDocument {
  const trimmed = payload.trim();
  if (!trimmed.startsWith(CHMED23A_PREFIX)) throw new Error("Not a CHMED23A transmission.");
  const json = new TextDecoder().decode(ungzip(base64ToBytes(trimmed.slice(CHMED23A_PREFIX.length))));
  return JSON.parse(json) as Chmed23aDocument;
}

function formatAmount(amount: number): string {
  if (amount === 0.5) return "½";
  if (amount === 0.25) return "¼";
  if (amount === 0.75) return "¾";
  return String(amount);
}

function formatDoseFromPosology(
  po: ChmedPosologyDetail | undefined,
  unit: string,
  fallbackAmount = 1,
): { dose: string; amount: number; morning: boolean; noon: boolean; evening: boolean; night: boolean; freeText?: string } {
  const normalizedUnit = unit || "Stk";
  if (!po) {
    return {
      dose: `${formatAmount(fallbackAmount)} ${normalizedUnit}`,
      amount: fallbackAmount,
      morning: false,
      noon: false,
      evening: false,
      night: false,
    };
  }

  if (po.t === 1 && Array.isArray(po.ds)) {
    const [m = 0, n = 0, e = 0, ni = 0] = po.ds;
    const nonZero = [m, n, e, ni].filter((val) => val > 0);
    const amount = nonZero.length > 0 ? nonZero[0] : fallbackAmount;
    const allEqual = nonZero.every((val) => val === amount);
    const dose = allEqual
      ? `${formatAmount(amount)} ${normalizedUnit}`
      : `${m}-${n}-${e}-${ni} ${normalizedUnit}`;
    return {
      dose,
      amount: amount > 0 ? amount : 1,
      morning: m > 0,
      noon: n > 0,
      evening: e > 0,
      night: ni > 0,
    };
  }

  return {
    dose: po.text || `${formatAmount(fallbackAmount)} ${normalizedUnit}`,
    amount: fallbackAmount,
    morning: false,
    noon: false,
    evening: false,
    night: false,
    freeText: po.text,
  };
}

export function chmed23aToMediplan(doc: Chmed23aDocument, importedDateKey?: string): Mediplan {
  const todayKey = importedDateKey || new Date().toISOString().slice(0, 10);
  const authorLabel = doc.hcPerson
    ? `${doc.hcPerson.fName} ${doc.hcPerson.lName}`.trim()
    : doc.hcOrg?.name || "";
  const patientLabel = doc.patient
    ? `${doc.patient.fName || ""} ${doc.patient.lName || ""}`.trim()
    : "";
  const defaultName = authorLabel
    ? `Mediplan – ${authorLabel}`
    : patientLabel
      ? `Mediplan – ${patientLabel}`
      : `Mediplan (${todayKey})`;

  const medications: MediplanMed[] = (doc.meds || []).map((med) => {
    const primaryPos = med.pos?.[0];
    const unit = primaryPos?.unit || "Stk";
    const parsed = formatDoseFromPosology(primaryPos?.po, unit, 1);
    const instructions = primaryPos?.appInstr || parsed.freeText || "";
    const prescriber = med.prscbBy || authorLabel || "";

    const chmedMed: ChmedMedicamentData = {
      id: String(med.id || ""),
      idType: (med.idType === 1 || med.idType === 2 || med.idType === 3 || med.idType === 4) ? med.idType : 1,
      autoMed: Boolean(med.autoMed),
      unit,
      amount: parsed.amount,
      ...(primaryPos?.dtFrom ? { dtFrom: primaryPos.dtFrom } : {}),
      ...(primaryPos?.dtTo ? { dtTo: primaryPos.dtTo } : {}),
      ...(primaryPos?.inRes ? { inReserve: true } : {}),
      ...(primaryPos?.relMeal ? { relativeToMeal: primaryPos.relMeal as ChmedMedicamentData["relativeToMeal"] } : {}),
      ...(primaryPos?.roa ? { routeOfAdministration: primaryPos.roa } : {}),
      ...(primaryPos?.moa ? { methodOfAdministration: primaryPos.moa } : {}),
    };

    return {
      name: String(med.id || "Medication"),
      dose: parsed.dose,
      morning: parsed.morning,
      noon: parsed.noon,
      evening: parsed.evening,
      night: parsed.night,
      instructions,
      reason: med.rsn || "",
      prescriber,
      chmed: chmedMed,
    };
  });

  const chmedDoc: ChmedDocumentData = {
    patient: {
      fName: doc.patient?.fName || "",
      lName: doc.patient?.lName || "",
      bdt: doc.patient?.bdt || "",
      gender: doc.patient?.gender || 3,
      lng: doc.patient?.lng || "de",
      ids: doc.patient?.ids?.length ? doc.patient.ids : [{ type: 2, val: `scanned-${Date.now()}` }],
      ...(doc.patient?.street ? { street: doc.patient.street } : {}),
      ...(doc.patient?.zip ? { zip: doc.patient.zip } : {}),
      ...(doc.patient?.city ? { city: doc.patient.city } : {}),
      ...(doc.patient?.country ? { country: doc.patient.country } : {}),
      ...(doc.patient?.phones ? { phones: doc.patient.phones } : {}),
      ...(doc.patient?.emails ? { emails: doc.patient.emails } : {}),
    },
    author: doc.auth === 1 ? 1 : 2,
    documentCreatedAt: doc.dt || new Date().toISOString(),
    ...(doc.rmk ? { remark: doc.rmk } : {}),
    ...(doc.hcPerson ? { healthcarePerson: doc.hcPerson } : {}),
    ...(doc.hcOrg ? { healthcareOrganization: doc.hcOrg } : {}),
  };

  return {
    id: doc.id && !doc.id.startsWith("mp") ? `mp-${doc.id}-${Date.now()}` : `mp-${Date.now()}`,
    name: defaultName,
    importedAt: todayKey,
    isActive: true,
    activationType: "auto",
    activeFrom: todayKey,
    activeUntil: null,
    activationPeriods: [{ from: todayKey, until: null }],
    planKind: "replacement",
    chmed: chmedDoc,
    medications,
  };
}

function normalizeChmed16a1To23a(legacy: any): Chmed23aDocument {
  const p = legacy.Patient || legacy.patient || {};
  const meds = legacy.Medicaments || legacy.meds || [];
  return {
    patient: {
      fName: p.FName || p.fName || "",
      lName: p.LName || p.lName || "",
      bdt: p.BDt || p.bdt || "",
      gender: p.Gender || p.gender || 3,
      lng: p.Lng || p.lng || "de",
      ids: (p.Ids || p.ids || [{ Type: 2, Val: "chmed16-patient" }]).map((id: any) => ({
        type: id.Type === 1 || id.type === 1 ? 1 : 2,
        val: String(id.Val ?? id.val ?? "unknown"),
        ...(id.SId || id.sId ? { sId: id.SId || id.sId } : {}),
      })),
      street: p.Street || p.street,
      zip: p.Zip || p.zip,
      city: p.City || p.city,
      phones: p.Phones || p.phones,
      emails: p.Emails || p.emails,
    },
    meds: meds.map((m: any) => {
      const posList = m.Pos || m.pos || [];
      const firstPos = posList[0] || {};
      const d = firstPos.D || (firstPos.po?.t === 1 ? firstPos.po.ds : null);
      return {
        id: String(m.Id || m.id || "Medication"),
        idType: m.IdType || m.idType || 1,
        autoMed: Boolean(m.AutoMed ?? m.autoMed),
        pos: [
          {
            po: Array.isArray(d) && d.length === 4
              ? { t: 1 as const, ds: [Number(d[0]) || 0, Number(d[1]) || 0, Number(d[2]) || 0, Number(d[3]) || 0] }
              : { t: 2 as const, text: String(m.AppInstr || firstPos.appInstr || "1x") },
            unit: String(m.Unit || firstPos.unit || "Stk"),
            dtFrom: firstPos.DtFrom || firstPos.dtFrom,
            dtTo: firstPos.DtTo || firstPos.dtTo,
            inRes: Boolean(firstPos.InRes ?? firstPos.inRes),
            relMeal: firstPos.RelMeal ?? firstPos.relMeal,
            appInstr: m.AppInstr || firstPos.appInstr,
          },
        ],
        rsn: m.TkgRsn || m.rsn,
        prscbBy: m.PrscbBy || m.prscbBy,
      };
    }),
    medType: 1,
    auth: (legacy.Auth || legacy.auth) === 1 ? 1 : 2,
    dt: legacy.Dt || legacy.dt || new Date().toISOString(),
    id: legacy.Id || legacy.id || `chmed16-${Date.now()}`,
    rmk: legacy.Rmk || legacy.rmk,
  };
}

export function parseMediplanQrPayload(rawPayload: string, importedDateKey?: string): Mediplan {
  const trimmed = rawPayload.trim();
  if (!trimmed) {
    throw new Error("Empty QR code payload.");
  }

  if (trimmed.startsWith(CHMED23A_PREFIX)) {
    const doc = decodeChmed23a(trimmed);
    return chmed23aToMediplan(doc, importedDateKey);
  }

  if (trimmed.startsWith(CHMED16A1_PREFIX)) {
    const json = new TextDecoder().decode(ungzip(base64ToBytes(trimmed.slice(CHMED16A1_PREFIX.length))));
    const legacy = JSON.parse(json);
    return chmed23aToMediplan(normalizeChmed16a1To23a(legacy), importedDateKey);
  }

  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    if (parsed.meds && parsed.patient) {
      return chmed23aToMediplan(parsed as Chmed23aDocument, importedDateKey);
    }
    if (parsed.Patient || parsed.Medicaments) {
      return chmed23aToMediplan(normalizeChmed16a1To23a(parsed), importedDateKey);
    }
  }

  throw new Error("Unrecognized eMediplan QR code format. Expected CHMED23A.");
}
