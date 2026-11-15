export type Tab = "cabinet" | "home" | "settings";
export type Dialog = "med" | "holiday" | "plan" | "holiday-view" | "stock" | "order" | "scan" | "day" | "mp-view" | "mp-edit" | "demo-picker" | null;
export type Lang = "de" | "en" | "fr" | "it" | "es";

export interface Medicine {
  name: string;
  times: string[];
  prescriber: string;
  stock: number;
  daily: number;
  status: string;
  dose?: string;
  instructions?: string;
  reason?: string;
}

export interface PatientProfile {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  phone: string;
  source: "mediplan" | "manual";
  practicePatientNumbers: Record<string, string>;
}

export interface Practice {
  id: string;
  name: string;
  email: string;
  city: string;
  phone: string;
  language: Lang;
  location: { address: string; postalCode: string; city: string; country: string; latitude: number; longitude: number };
}

export interface MedicationOrderItem {
  medicineName: string;
  dose: string;
  quantity: number;
  packageSize: "large" | "small";
}

export interface MedicationOrder {
  id: string;
  patientProfileId: string;
  patientName: string;
  practiceId: string;
  practiceName: string;
  items: MedicationOrderItem[];
  createdAt: string;
  submittedAt: string;
  expiresAt: string;
  status: "submitted" | "completed" | "cancelled";
}

export interface MediplanMed {
  name: string;
  dose: string;
  morning: boolean;
  noon: boolean;
  evening: boolean;
  night: boolean;
  instructions: string;
  reason: string;
  prescriber: string;
  trackingMode?: "mandatory" | "optional";
  includeInCabinet?: boolean;
  chmed?: ChmedMedicamentData;
}

export interface AdHocIntake {
  id: string;
  mediplanId: string;
  mediplanName: string;
  medicationName: string;
  dose: string;
  time: string;
  createdAt: string;
  stockDeducted?: boolean;
}

export type AdHocHistory = Record<string, AdHocIntake[]>;

export interface ChmedPatientId {
  type: 1 | 2;
  val: string;
  sId?: string;
}

export interface ChmedPatient {
  fName: string;
  lName: string;
  bdt: string;
  gender: 1 | 2 | 3;
  lng: string;
  ids: ChmedPatientId[];
  street?: string;
  zip?: string;
  city?: string;
  country?: string;
  phones?: string[];
  emails?: string[];
}

export interface ChmedDocumentData {
  patient: ChmedPatient;
  author: 1 | 2;
  documentCreatedAt: string;
  remark?: string;
  healthcarePerson?: { fName: string; lName: string; gln?: string; zsr?: string };
  healthcareOrganization?: { name: string; street: string; zip: string; city: string; country?: string; gln?: string; zsr?: string };
}

export interface ChmedMedicamentData {
  id: string;
  idType: 1 | 2 | 3 | 4;
  autoMed: boolean;
  unit: string;
  amount: number;
  dtFrom?: string;
  dtTo?: string;
  inReserve?: boolean;
  relativeToMeal?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  routeOfAdministration?: string;
  methodOfAdministration?: string;
}

export interface ActivationPeriod {
  from: string;
  until?: string | null;
  fromPeriod?: string;
  untilPeriod?: string;
}

export interface Mediplan {
  id: string;
  name: string;
  importedAt: string;
  isActive: boolean;
  activationType: "auto" | "manual";
  activeFrom?: string;
  activeUntil?: string | null;
  activationPeriods?: ActivationPeriod[];
  planKind?: "replacement" | "supplemental";
  chmed?: ChmedDocumentData;
  medications: MediplanMed[];
}

export interface HolidayPlanItem {
  key: string;
  mediplanId: string;
  mediplanName: string;
  medicationName: string;
  dose: string;
  administrations: number;
  packed: boolean;
}

export interface HolidayPlan {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  bufferDays: number;
  dateMode?: "dates" | "duration";
  durationDays?: number;
  items: HolidayPlanItem[];
}

export interface NotifPrefs {
  enabled: boolean;
  timing: "before" | "at" | "after";
  minBefore: number;
  minAfter: number;
  missedAlert: boolean;
  times: Record<string, string>;
  format?: "general" | "detailed";
}

export type DoseTakenState = "taken" | "delayed";
