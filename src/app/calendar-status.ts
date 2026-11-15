import { periodKeys, periods } from "./data";
import type { DoseTakenState, Mediplan } from "./types";
import { isPlanActiveOn } from "./mediplan-activity";
import { isOptionalMed } from "./utils";

export type CalendarDayStatus = "missed" | "delayed" | "complete" | "no-plan";

export interface ScheduledDose {
  id: string;
  period: string;
  medicationIndex: number;
  medication: Mediplan["medications"][number];
  mediplanId: string;
  mediplanName: string;
}

export interface OptionalMedicationEntry {
  id: string;
  medicationIndex: number;
  medication: Mediplan["medications"][number];
  mediplanId: string;
  mediplanName: string;
  patientName: string;
  isOwnPlan: boolean;
}

export type ScheduleHistory = Record<string, ScheduledDose[]>;

export function calendarDateKey(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getScheduledDosesForDate(key: string, mediplans: Mediplan[], scheduleHistory?: ScheduleHistory): ScheduledDose[] {
  if (scheduleHistory && Object.prototype.hasOwnProperty.call(scheduleHistory, key)) {
    return scheduleHistory[key].filter((dose) => !isOptionalMed(dose.medication));
  }
  return mediplans
    .filter((plan) => isPlanActiveOn(plan, key))
    .flatMap((plan) =>
      plan.medications.flatMap((medication, medicationIndex) => {
        if (isOptionalMed(medication)) return [];
        return periods.flatMap((period, periodIndex) =>
          medication[periodKeys[periodIndex]] && isPlanActiveOn(plan, key, period)
            ? [{
                id: `${plan.id}:${medicationIndex}:${period}`,
                period,
                medicationIndex,
                medication,
                mediplanId: plan.id,
                mediplanName: plan.name,
              }]
            : [],
        );
      }),
    );
}

export function getOptionalMedicationsForDate(key: string, mediplans: Mediplan[]): OptionalMedicationEntry[] {
  return mediplans
    .filter((plan) => isPlanActiveOn(plan, key))
    .flatMap((plan) => {
      const patient = plan.chmed?.patient;
      const patientName = patient && (patient.fName || patient.lName)
        ? `${patient.fName} ${patient.lName}`.trim()
        : plan.name;
      const isOwnPlan = plan.id.startsWith("own-") || plan.chmed?.author === 2;
      return plan.medications.flatMap((medication, medicationIndex) =>
        isOptionalMed(medication)
          ? [{
              id: `${plan.id}:${medicationIndex}:optional`,
              medicationIndex,
              medication,
              mediplanId: plan.id,
              mediplanName: plan.name,
              patientName,
              isOwnPlan,
            }]
          : [],
      );
    });
}

export function archivePastSchedules(
  mediplans: Mediplan[],
  existingHistory: ScheduleHistory,
  today: Date = new Date(),
): ScheduleHistory {
  const starts = mediplans.flatMap((plan) => [
    plan.importedAt,
    ...(plan.activationPeriods || []).map((period) => period.from),
  ]).filter(Boolean).sort();
  if (starts.length === 0) return existingHistory;

  const [year, month, day] = starts[0].split("-").map(Number);
  const cursor = new Date(year, month - 1, day);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const archived = { ...existingHistory };
  while (cursor < end) {
    const key = calendarDateKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    if (!Object.prototype.hasOwnProperty.call(archived, key)) {
      archived[key] = getScheduledDosesForDate(key, mediplans);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return archived;
}

export function getCalendarDayStatus(
  year: number,
  monthIndex: number,
  day: number,
  mediplans: Mediplan[],
  doseHistory: Record<string, Record<string, DoseTakenState>>,
  scheduleHistory?: ScheduleHistory,
): CalendarDayStatus {
  const key = calendarDateKey(year, monthIndex, day);
  const scheduledDoses = getScheduledDosesForDate(key, mediplans, scheduleHistory);

  if (scheduledDoses.length === 0) return "no-plan";

  const states = doseHistory[key] || {};
  if (scheduledDoses.some((dose) => !states[dose.id])) return "missed";

  const delayedPeriods = new Set(
    scheduledDoses.filter((dose) => states[dose.id] === "delayed").map((dose) => dose.period),
  );
  if (delayedPeriods.size >= 2) return "missed";
  if (delayedPeriods.size === 1) return "delayed";
  return "complete";
}
