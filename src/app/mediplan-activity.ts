import { periods } from "./data";
import type { ActivationPeriod, DoseTakenState, Mediplan } from "./types";

const ONE_HOUR_MS = 60 * 60 * 1000;
const DEFAULT_PERIOD_TIMES: Record<string, string> = {
  Morning: "07:30",
  Noon: "12:00",
  Evening: "18:30",
  Night: "22:00",
};

function periodIndex(period?: string): number {
  if (!period) return 0;
  if (period === "AfterNight") return periods.length;
  const idx = periods.indexOf(period);
  return idx === -1 ? 0 : idx;
}

function isPeriodCoveredByWindow(window: ActivationPeriod, dateKey: string, pIdx: number): boolean {
  if (dateKey < window.from) return false;
  if (dateKey === window.from) {
    const startIdx = window.fromPeriod ? periodIndex(window.fromPeriod) : 0;
    if (pIdx < startIdx) return false;
  }
  if (window.until) {
    if (dateKey > window.until) return false;
    if (dateKey === window.until) {
      const endIdx = window.untilPeriod ? periodIndex(window.untilPeriod) : 0;
      if (pIdx >= endIdx) return false;
    }
  }
  return true;
}

export function getActivationPeriods(plan: Mediplan): ActivationPeriod[] {
  if (plan.activationPeriods?.length) return plan.activationPeriods;
  if (!plan.isActive && !plan.activeUntil) return [];
  return [{ from: plan.activeFrom || plan.importedAt, until: plan.activeUntil || null }];
}

export function isPlanActiveOn(plan: Mediplan, dateKey: string, period?: string): boolean {
  const windows = getActivationPeriods(plan);
  if (period) {
    const pIdx = periodIndex(period);
    return windows.some((w) => isPeriodCoveredByWindow(w, dateKey, pIdx));
  }
  return periods.some((_, pIdx) => windows.some((w) => isPeriodCoveredByWindow(w, dateKey, pIdx)));
}

/**
 * Determines the first period today whose intake window (scheduled time + 1h) has not yet passed.
 * If all windows today have passed, indicates that the plan should start tomorrow morning.
 */
export function getFirstActivePeriodForToday(
  periodTimes: Record<string, string> = DEFAULT_PERIOD_TIMES,
  now: Date = new Date(),
): { startTomorrow: boolean; fromPeriod?: string } {
  for (let i = 0; i < periods.length; i += 1) {
    const period = periods[i];
    const timeStr = periodTimes[period] || DEFAULT_PERIOD_TIMES[period];
    const [hh, mm] = timeStr.split(":").map(Number);
    const scheduledAt = new Date(now);
    scheduledAt.setHours(hh || 0, mm || 0, 0, 0);
    if (now.getTime() - scheduledAt.getTime() < ONE_HOUR_MS) {
      return {
        startTomorrow: false,
        fromPeriod: i === 0 ? undefined : period,
      };
    }
  }
  return { startTomorrow: true, fromPeriod: undefined };
}

/**
 * When deactivating a plan today, preserves any periods earlier today in which a dose
 * from this plan was already recorded as taken/delayed.
 */
export function getDeactivationCutoffPeriod(
  plan: Mediplan,
  todayDoseStates: Record<string, DoseTakenState> = {},
): string | undefined {
  let maxTakenIdx = -1;
  plan.medications.forEach((_, medIdx) => {
    periods.forEach((period, pIdx) => {
      const id = `${plan.id}:${medIdx}:${period}`;
      if (todayDoseStates[id]) {
        maxTakenIdx = Math.max(maxTakenIdx, pIdx);
      }
    });
  });
  if (maxTakenIdx === -1) return undefined;
  return maxTakenIdx + 1 < periods.length ? periods[maxTakenIdx + 1] : "AfterNight";
}

export function activatePlan(plan: Mediplan, from: string, fromPeriod?: string): Mediplan {
  const existing = getActivationPeriods(plan);
  if (existing.some((period) => !period.until)) return { ...plan, isActive: true };

  // If the most recent window started before `from` and was closed on `from`, re-open it cleanly
  const lastIdx = existing.length - 1;
  if (lastIdx >= 0 && existing[lastIdx].until === from && existing[lastIdx].from < from) {
    const reopened = existing.map((w, idx) =>
      idx === lastIdx ? { from: w.from, until: null, ...(w.fromPeriod ? { fromPeriod: w.fromPeriod } : {}) } : w,
    );
    return {
      ...plan,
      isActive: true,
      activeFrom: reopened[0].from,
      activeUntil: null,
      activationPeriods: reopened,
    };
  }

  const nextWindow: ActivationPeriod = {
    from,
    until: null,
    ...(fromPeriod ? { fromPeriod } : {}),
  };
  const updated = [...existing, nextWindow];
  return {
    ...plan,
    isActive: true,
    activeFrom: updated[0]?.from || from,
    activeUntil: null,
    activationPeriods: updated,
  };
}

export function deactivatePlan(plan: Mediplan, until: string, untilPeriod?: string): Mediplan {
  const existing = getActivationPeriods(plan);
  const closed = existing
    .map((window) => {
      if (window.until) return window;
      return {
        ...window,
        until,
        ...(untilPeriod ? { untilPeriod } : {}),
      };
    })
    .filter((window) => {
      if (window.from < until) return true;
      if (window.from > until) return false;
      // window.from === until: keep only if at least one period on `until` is covered
      const startIdx = window.fromPeriod ? periodIndex(window.fromPeriod) : 0;
      const endIdx = window.untilPeriod ? periodIndex(window.untilPeriod) : 0;
      return startIdx < endIdx;
    });

  return {
    ...plan,
    isActive: false,
    activeUntil: until,
    activationPeriods: closed,
  };
}
