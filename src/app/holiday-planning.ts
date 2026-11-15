import { getScheduledDosesForDate } from "./calendar-status";
import type { HolidayPlanItem, Mediplan } from "./types";

function parseDateKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function calculateHolidayItems(
  mediplans: Mediplan[],
  startDate: string,
  endDate: string,
  bufferDays: number,
): HolidayPlanItem[] {
  if (!startDate || !endDate || endDate < startDate) return [];

  const counts = new Map<string, HolidayPlanItem>();
  const current = parseDateKey(startDate);
  const last = parseDateKey(endDate);
  last.setDate(last.getDate() + Math.max(0, bufferDays));

  while (current <= last) {
    for (const dose of getScheduledDosesForDate(toDateKey(current), mediplans)) {
      const key = `${dose.mediplanId}:${dose.medicationIndex}`;
      const existing = counts.get(key);
      if (existing) {
        existing.administrations += 1;
      } else {
        counts.set(key, {
          key,
          mediplanId: dose.mediplanId,
          mediplanName: dose.mediplanName,
          medicationName: dose.medication.name,
          dose: dose.medication.dose,
          administrations: 1,
          packed: false,
        });
      }
    }
    current.setDate(current.getDate() + 1);
  }

  return [...counts.values()];
}
