import practicesJson from "./practices.json";
import type { Lang, MedicationOrder, MedicationOrderItem, Mediplan, PatientProfile, Practice } from "./types";
import { formatDate } from "./date-format";
import { readStoredJson, writeStoredJson } from "./storage";

const PROFILE_KEY = "digimed-demo:patient-profiles";
const FAVORITES_KEY = "digimed-demo:practice-favorites";
const ORDERS_KEY = "digimed-demo:orders";

export const practices = practicesJson as Practice[];

function readJson<T>(key: string, fallback: T): T {
  return readStoredJson(key, fallback);
}

function writeJson(key: string, value: unknown) {
  writeStoredJson(key, value);
}

export function patientProfileId(plan: Mediplan) {
  const identifier = plan.chmed?.patient.ids[0];
  return identifier ? `${identifier.type}:${identifier.sId || "insurance"}:${identifier.val}` : `plan:${plan.id}`;
}

export function derivePatientProfiles(mediplans: Mediplan[]): PatientProfile[] {
  const saved = readJson<PatientProfile[]>(PROFILE_KEY, []);
  const savedById = new Map(saved.map((profile) => [profile.id, profile]));
  const derived = new Map<string, PatientProfile>();
  for (const plan of mediplans) {
    const patient = plan.chmed?.patient;
    if (!patient) continue;
    const id = patientProfileId(plan);
    derived.set(id, savedById.get(id) || {
      id,
      firstName: patient.fName,
      lastName: patient.lName,
      birthDate: patient.bdt,
      phone: patient.phones?.[0] || "",
      source: "mediplan",
      practicePatientNumbers: {},
    });
  }
  for (const profile of saved) if (!derived.has(profile.id)) derived.set(profile.id, profile);
  return [...derived.values()];
}

export function savePatientProfile(profile: PatientProfile) {
  const profiles = readJson<PatientProfile[]>(PROFILE_KEY, []);
  writeJson(PROFILE_KEY, [...profiles.filter((candidate) => candidate.id !== profile.id), { ...profile, source: "manual" }]);
}

export function loadFavoritePracticeIds() { return readJson<string[]>(FAVORITES_KEY, []); }
export function saveFavoritePracticeIds(ids: string[]) { writeJson(FAVORITES_KEY, ids); }
export function loadOrders() { return readJson<MedicationOrder[]>(ORDERS_KEY, []).map((order) => ({ ...order, items: order.items.map((item) => ({ ...item, packageSize: item.packageSize || "large" })) })); }
export function saveOrders(orders: MedicationOrder[]) { writeJson(ORDERS_KEY, orders); }

export function effectiveOrderStatus(order: MedicationOrder, now = new Date()): MedicationOrder["status"] | "expired" {
  return order.status === "submitted" && new Date(order.expiresAt) <= now ? "expired" : order.status;
}

export function orderItemsByPatient(mediplans: Mediplan[], selectedNames: string[]) {
  const selected = new Set(selectedNames);
  const groups = new Map<string, Map<string, MedicationOrderItem>>();
  for (const plan of mediplans) {
    if (!plan.chmed?.patient) continue;
    const profileId = patientProfileId(plan);
    const items = groups.get(profileId) || new Map<string, MedicationOrderItem>();
    for (const medication of plan.medications) {
      if (selected.has(medication.name)) items.set(medication.name, { medicineName: medication.name, dose: medication.dose, quantity: 1, packageSize: "large" });
    }
    if (items.size) groups.set(profileId, items);
  }
  return new Map([...groups].map(([profileId, items]) => [profileId, [...items.values()]]));
}

export function hasRecentDuplicateOrder(orders: MedicationOrder[], profileId: string, items: MedicationOrderItem[], now = new Date()) {
  const names = new Set(items.map((item) => item.medicineName));
  return orders.some((order) => order.patientProfileId === profileId && effectiveOrderStatus(order, now) === "submitted" && order.items.some((item) => names.has(item.medicineName)));
}

export function buildOrderEmail(practice: Practice, profile: PatientProfile, items: MedicationOrderItem[], _appLang: Lang) {
  const patientNumber = profile.practicePatientNumbers[practice.id];
  const copy = {
    de: { subject: "Medikamentenbestellung", hello: "Guten Tag", intro: "Ich möchte folgende Medikamente bestellen:", large: "gross", small: "klein", pack: "Packung(en)", birth: "Geburtsdatum", phone: "Telefon", number: "Patientennummer", close: "Bitte bestätigen Sie die Bestellung. Vielen Dank." },
    en: { subject: "Medication order", hello: "Hello", intro: "I would like to order the following medication:", large: "large", small: "small", pack: "pack(s)", birth: "Date of birth", phone: "Phone", number: "Patient number", close: "Please confirm this order. Thank you." },
    fr: { subject: "Commande de médicaments", hello: "Bonjour", intro: "Je souhaite commander les médicaments suivants :", large: "grande", small: "petite", pack: "boîte(s)", birth: "Date de naissance", phone: "Téléphone", number: "Numéro de patient", close: "Veuillez confirmer la commande. Merci." },
    it: { subject: "Ordine di medicinali", hello: "Buongiorno", intro: "Vorrei ordinare i seguenti medicinali:", large: "grande", small: "piccola", pack: "confezione/i", birth: "Data di nascita", phone: "Telefono", number: "Numero paziente", close: "Si prega di confermare l'ordine. Grazie." },
    es: { subject: "Pedido de medicamentos", hello: "Buenos días", intro: "Quisiera pedir los siguientes medicamentos:", large: "grande", small: "pequeño", pack: "paquete(s)", birth: "Fecha de nacimiento", phone: "Teléfono", number: "Número de paciente", close: "Por favor, confirme el pedido. Gracias." },
  }[practice.language || "de"];
  const subject = `${copy.subject} - ${profile.firstName} ${profile.lastName}`;
  const lines = [copy.hello, "", copy.intro, ...items.map((item) => `- ${item.medicineName}: ${item.quantity} ${copy.pack}, ${copy[item.packageSize || "large"]}`), "", `Patient: ${profile.firstName} ${profile.lastName}`, `${copy.birth}: ${formatDate(profile.birthDate)}`, `${copy.phone}: ${profile.phone}`, ...(patientNumber ? [`${copy.number}: ${patientNumber}`] : []), "", copy.close];
  return `mailto:${practice.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
