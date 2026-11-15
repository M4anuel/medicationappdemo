import type { ChmedDocumentData, Mediplan } from "./types";

export function createDemoChmedDocumentData(documentCreatedAt: string): ChmedDocumentData {
  return {
    patient: {
      fName: "Doris",
      lName: "Muster",
      bdt: "1950-03-23",
      gender: 2,
      lng: "de",
      ids: [{ type: 2, sId: "urn:digimed:demo-patient", val: "demo-patient-001" }],
      street: "Musterstrasse 2",
      zip: "3000",
      city: "Bern",
      phones: ["+41 79 123 45 67"],
    },
    author: 2,
    documentCreatedAt,
    remark: "Demodatensatz - keine echten Patientendaten",
  };
}

export const meds = [
  { name: "Bisoprolol", times: ["Morning"], prescriber: "Dr. Mara Klein", stock: 12, daily: 0.5, status: "due" },
  { name: "Metformin XR", times: ["Morning", "Evening"], prescriber: "City Diabetes Clinic", stock: 18, daily: 2, status: "taken" },
  { name: "Vitamin D3", times: ["Noon"], prescriber: "Dr. Mara Klein", stock: 40, daily: 1, status: "upcoming" },
  { name: "Atorvastatin", times: ["Night"], prescriber: "Cardiology North", stock: 5, daily: 1, status: "missed" },
];

export const initialMediplans: Mediplan[] = [
  {
    id: "mp1",
    name: "Quartalscheck – Dr. Mara Klein",
    importedAt: "2026-06-01",
    isActive: true,
    activationType: "auto",
    chmed: createDemoChmedDocumentData("2026-06-01T10:00:00+02:00"),
    medications: [
      { name: "Bisoprolol", dose: "½ Tablette", morning: true, noon: false, evening: false, night: false, instructions: "Mit Wasser vor dem Frühstück nehmen.", reason: "Herzrhythmusstabilisierung", prescriber: "Dr. Mara Klein", chmed: { id: "Bisoprolol", idType: 1, autoMed: false, unit: "Stk", amount: 0.5, dtFrom: "2026-06-01", relativeToMeal: 1 } },
      { name: "Metformin XR", dose: "1 Tablette", morning: true, noon: false, evening: true, night: false, instructions: "Nach dem Essen nehmen. Nicht zerkleinern.", reason: "Blutzuckerregulierung", prescriber: "City Diabetes Clinic", chmed: { id: "Metformin XR", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01", relativeToMeal: 3 } },
      { name: "Vitamin D3", dose: "2 Tropfen", morning: false, noon: true, evening: false, night: false, instructions: "Am besten zu einer fetthaltigen Mahlzeit.", reason: "Vitaminmangel", prescriber: "Dr. Mara Klein", chmed: { id: "Vitamin D3", idType: 1, autoMed: false, unit: "Trpf", amount: 2, dtFrom: "2026-06-01", relativeToMeal: 5 } },
      { name: "Atorvastatin", dose: "1 Tablette", morning: false, noon: false, evening: false, night: true, instructions: "Zur Schlafenszeit nehmen.", reason: "Cholesterinmanagement", prescriber: "Cardiology North", chmed: { id: "Atorvastatin", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01" } },
      { name: "Zoledronsäure-Infusion", dose: "5 mg i.v.", morning: false, noon: false, evening: false, night: false, instructions: "Jährliche Infusion. Letzte: März 2026. Nächste: März 2027. Intravenöse Gabe in der Klinik, Arzttermin erforderlich.", reason: "Osteoporose-Behandlung", prescriber: "Dr. Mara Klein", chmed: { id: "Zoledronsäure-Infusion 5 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2027-03-01" } },
    ],
  },
  {
    id: "mp2",
    name: "Diabetes-Nachsorge",
    importedAt: "2026-03-12",
    isActive: false,
    activationType: "manual",
    chmed: createDemoChmedDocumentData("2026-03-12T10:00:00+01:00"),
    medications: [
      { name: "Metformin XR", dose: "1 Tablette", morning: true, noon: false, evening: true, night: false, instructions: "Nach dem Essen nehmen.", reason: "Blutzuckerregulierung", prescriber: "City Diabetes Clinic", chmed: { id: "Metformin XR", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-03-12", relativeToMeal: 3 } },
      { name: "Vitamin B12", dose: "1000 µg Injektion", morning: false, noon: false, evening: false, night: false, instructions: "Alle 2 Monate. Letzte Injektion: 01.06.2026. Nächste: 01.08.2026. Intramuskuläre Injektion durch Fachpersonal.", reason: "B12-Mangel (Metformin-bedingt)", prescriber: "City Diabetes Clinic", chmed: { id: "Vitamin B12 1000 µg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-08-01" } },
    ],
  },
];

export interface DemoMediplanPreset {
  key: string;
  patientLabel: string;
  subtitle: Record<"de" | "en" | "fr", string>;
  plan: Mediplan;
}

export const demoMediplanPresets: DemoMediplanPreset[] = [
  {
    key: "doris",
    patientLabel: "Doris Muster (1950 · Bern)",
    subtitle: {
      de: "Herz-Kreislauf & Diabetes · 5 Medikamente (Dr. Mara Klein)",
      en: "Cardiovascular & Diabetes · 5 medications (Dr. Mara Klein)",
      fr: "Cardiovasculaire et diabète · 5 médicaments (Dr Mara Klein)",
    },
    plan: initialMediplans[0],
  },
  {
    key: "lukas",
    patientLabel: "Lukas Meier (1968 · Zürich)",
    subtitle: {
      de: "Rheumatologie & Schmerztherapie · 4 Medikamente (Dr. Stefan Weber)",
      en: "Rheumatology & Pain Management · 4 medications (Dr. Stefan Weber)",
      fr: "Rhumatologie et douleur · 4 médicaments (Dr Stefan Weber)",
    },
    plan: {
      id: "demo-preset-lukas",
      name: "Rheuma-Basistherapie – Dr. Stefan Weber",
      importedAt: "2026-06-01",
      isActive: true,
      activationType: "manual",
      chmed: {
        patient: {
          fName: "Lukas",
          lName: "Meier",
          bdt: "1968-09-14",
          gender: 1,
          lng: "de",
          ids: [{ type: 2, sId: "urn:digimed:demo-patient", val: "demo-patient-002" }],
          street: "Bahnhofstrasse 42",
          zip: "8001",
          city: "Zürich",
          phones: ["+41 78 456 78 90"],
        },
        author: 1,
        documentCreatedAt: "2026-06-01T09:15:00+02:00",
        healthcarePerson: { fName: "Stefan", lName: "Weber", gln: "7601000884123", zsr: "Z441122" },
        healthcareOrganization: { name: "Rheumazentrum Zürich", street: "Talstrasse 18", zip: "8001", city: "Zürich", country: "CH" },
        remark: "Demodatensatz - Laborkontrolle alle 8 Wochen",
      },
      medications: [
        { name: "Pantoprazol", dose: "1 Tablette (40 mg)", morning: true, noon: false, evening: false, night: false, instructions: "30 Minuten vor dem Frühstück unzerkaut einnehmen.", reason: "Magenschutz", prescriber: "Dr. Stefan Weber", chmed: { id: "Pantoprazol 40 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01", relativeToMeal: 1 } },
        { name: "Naproxen", dose: "1 Tablette (500 mg)", morning: true, noon: false, evening: true, night: false, instructions: "Zu den Mahlzeiten mit reichlich Wasser einnehmen.", reason: "Gelenkentzündung & Schmerzen", prescriber: "Dr. Stefan Weber", chmed: { id: "Naproxen 500 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01", relativeToMeal: 2 } },
        { name: "Folsäure", dose: "1 Tablette (5 mg)", morning: false, noon: true, evening: false, night: false, instructions: "Mit Flüssigkeit einnehmen.", reason: "Folsäure-Substitution unter Methotrexat", prescriber: "Dr. Stefan Weber", chmed: { id: "Folsäure 5 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01" } },
        { name: "Methotrexat Fertigspritze", dose: "15 mg s.c.", morning: false, noon: false, evening: false, night: false, instructions: "1× wöchentlich jeweils am Mittwochabend subkutan injizieren.", reason: "Rheumatoide Arthritis", prescriber: "Dr. Stefan Weber", chmed: { id: "Methotrexat 15 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01" } },
      ],
    },
  },
  {
    key: "elena",
    patientLabel: "Elena Rossi (1985 · Lugano)",
    subtitle: {
      de: "Asthma, Allergie & Eisenmangel · 4 Medikamente (Dr. Chiara Bernasconi)",
      en: "Asthma, Allergy & Iron Therapy · 4 medications (Dr. Chiara Bernasconi)",
      fr: "Asthme, allergie et fer · 4 médicaments (Dr Chiara Bernasconi)",
    },
    plan: {
      id: "demo-preset-elena",
      name: "Piano terapeutico – Dr. Chiara Bernasconi",
      importedAt: "2026-06-01",
      isActive: true,
      activationType: "manual",
      chmed: {
        patient: {
          fName: "Elena",
          lName: "Rossi",
          bdt: "1985-11-05",
          gender: 2,
          lng: "it",
          ids: [{ type: 2, sId: "urn:digimed:demo-patient", val: "demo-patient-003" }],
          street: "Via Nassa 15",
          zip: "6900",
          city: "Lugano",
          phones: ["+41 76 987 65 43"],
        },
        author: 1,
        documentCreatedAt: "2026-06-01T14:30:00+02:00",
        healthcarePerson: { fName: "Chiara", lName: "Bernasconi", gln: "7601000553210", zsr: "T998877" },
        healthcareOrganization: { name: "Studio Medico Ceresio", street: "Via Pessina 9", zip: "6900", city: "Lugano", country: "CH" },
        remark: "Demodatensatz - Lungenfunktionskontrolle im Herbst",
      },
      medications: [
        { name: "Eisenbisglycinat", dose: "1 Kapsel (50 mg)", morning: true, noon: false, evening: false, night: false, instructions: "Nüchtern mit einem Glas Orangensaft einnehmen.", reason: "Eisenmangel", prescriber: "Dr. Chiara Bernasconi", chmed: { id: "Eisenbisglycinat 50 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01", relativeToMeal: 4 } },
        { name: "Symbicort Turbohaler", dose: "2 Hübe (160/4.5 µg)", morning: true, noon: false, evening: true, night: false, instructions: "Nach der Inhalation den Mund mit Wasser ausspülen.", reason: "Asthma-Erhaltungstherapie", prescriber: "Dr. Chiara Bernasconi", chmed: { id: "Symbicort Turbohaler 160/4.5", idType: 1, autoMed: false, unit: "Hub", amount: 2, dtFrom: "2026-06-01" } },
        { name: "Cetirizin", dose: "1 Tablette (10 mg)", morning: false, noon: false, evening: false, night: true, instructions: "Abends vor dem Schlafengehen einnehmen.", reason: "Saisonale Allergie", prescriber: "Dr. Chiara Bernasconi", chmed: { id: "Cetirizin 10 mg", idType: 1, autoMed: false, unit: "Stk", amount: 1, dtFrom: "2026-06-01" } },
        { name: "Salbutamol Dosieraerosol", dose: "1–2 Hübe (100 µg)", morning: false, noon: false, evening: false, night: false, instructions: "Bei akuter Atemnot oder vor sportlicher Belastung.", reason: "Bedarfsmedikation bei Atemnot", prescriber: "Dr. Chiara Bernasconi", chmed: { id: "Salbutamol 100 mcg", idType: 1, autoMed: false, unit: "Hub", amount: 1, dtFrom: "2026-06-01", inReserve: true } },
      ],
    },
  },
];

export const periods = ["Morning", "Noon", "Evening", "Night"];
export const periodKeys = ["morning", "noon", "evening", "night"] as const;
export const days = Array.from({ length: 31 }, (_, i) => i + 1);
