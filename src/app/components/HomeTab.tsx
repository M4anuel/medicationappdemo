import { CalendarDays, Check, ChevronLeft, ChevronRight, Luggage, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { periodKeys, periods } from "../data";
import { calendarDateKey, getCalendarDayStatus, getOptionalMedicationsForDate } from "../calendar-status";
import type { OptionalMedicationEntry, ScheduleHistory } from "../calendar-status";
import { T } from "../translations";
import type { AdHocHistory, Dialog, DoseTakenState, HolidayPlan, Lang, Medicine, Mediplan } from "../types";
import { StatusBadge } from "./StatusBadge";
import { isPlanActiveOn } from "../mediplan-activity";
import { formatDate } from "../date-format";
import { isOptionalMed } from "../utils";

const ONE_HOUR_MS = 60 * 60 * 1000;

interface HomeTabProps {
  compact: boolean;
  onToggleCompact: () => void;
  onOpenDialog: (dialog: Dialog) => void;
  onSelectMedicine: (medicine: Medicine) => void;
  onSelectDate: (date: Date) => void;
  lang: Lang;
  mediplans: Mediplan[];
  periodTimes: Record<string, string>;
  takenDoseStates: Record<string, DoseTakenState>;
  doseHistory: Record<string, Record<string, DoseTakenState>>;
  scheduleHistory: ScheduleHistory;
  adHocHistory: AdHocHistory;
  onToggleDoseTaken: (id: string, takenState: DoseTakenState, medicineName: string) => void;
  onLogAdHocIntake: (entry: OptionalMedicationEntry) => void;
  onRemoveAdHocIntake: (dateKey: string, intakeId: string) => void;
  holidayPlans: HolidayPlan[];
  onNewHolidayPlan: () => void;
  onOpenHolidayPlan: (plan: HolidayPlan) => void;
}

function formatToday(date: Date, lang: Lang, count: number) {
  const locale = { de: "de-DE", en: "en-GB", fr: "fr-FR", it: "it-IT", es: "es-ES" }[lang];
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(date);
  const dateLabel = `${weekday}, ${formatDate(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`)}`;
  return count === 0 ? `${dateLabel} - ${lang === "de" ? "keine Medikamente" : "no medicines"}` : `${dateLabel} - ${count} ${lang === "de" ? "Medikamente" : "medicines"}`;
}

function scheduledAtForToday(period: string, fallbackIndex: number, periodTimes: Record<string, string>, now: Date) {
  const fallbackTimes = ["07:30", "12:00", "18:30", "22:00"];
  const [hh, mm] = (periodTimes[period] || fallbackTimes[fallbackIndex]).split(":").map(Number);
  const scheduledAt = new Date(now);
  scheduledAt.setHours(hh || 0, mm || 0, 0, 0);
  return scheduledAt;
}

function baseStatus(scheduledAt: Date, now: Date) {
  const diff = now.getTime() - scheduledAt.getTime();
  if (diff < 0) return "upcoming";
  if (diff >= ONE_HOUR_MS) return "missed";
  return "untaken";
}

export function HomeTab({
  compact,
  onToggleCompact,
  onOpenDialog,
  onSelectMedicine,
  onSelectDate,
  lang,
  mediplans,
  periodTimes,
  takenDoseStates,
  doseHistory,
  scheduleHistory,
  adHocHistory,
  onToggleDoseTaken,
  onLogAdHocIntake,
  onRemoveAdHocIntake,
  holidayPlans,
  onNewHolidayPlan,
  onOpenHolidayPlan,
}: HomeTabProps) {
  const t = T[lang];
  const [now, setNow] = useState(() => new Date());
  const [displayMonth, setDisplayMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const days = Array.from({ length: new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate() }, (_, i) => i + 1);
  const locale = { de: "de-DE", en: "en-GB", fr: "fr-FR", it: "it-IT", es: "es-ES" }[lang];
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(displayMonth);
  const monthValue = `${displayMonth.getFullYear()}-${String(displayMonth.getMonth() + 1).padStart(2, "0")}`;
  const firstWeekday = (new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1).getDay() + 6) % 7;
  const moveMonth = (amount: number) => {
    setDisplayMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const scheduledDoses = mediplans
    .filter((mp) => isPlanActiveOn(mp, todayKey))
    .flatMap((mp) =>
      mp.medications.flatMap((med, medIndex) => {
        if (isOptionalMed(med)) return [];
        return periods.flatMap((period, periodIndex) => {
          const periodKey = periodKeys[periodIndex];
          if (!med[periodKey] || !isPlanActiveOn(mp, todayKey, period)) return [];

          const id = `${mp.id}:${medIndex}:${period}`;
          const scheduledAt = scheduledAtForToday(period, periodIndex, periodTimes, now);
          const savedState = takenDoseStates[id];
          const status = savedState || baseStatus(scheduledAt, now);
          const details: Medicine = {
            name: med.name,
            times: [period],
            prescriber: med.prescriber,
            stock: 0,
            daily: 1,
            status,
            dose: med.dose,
            instructions: med.instructions,
            reason: med.reason,
          };

          const patient = mp.chmed?.patient;
          return [{ id, period, mediplanName: mp.name, medicine: med, scheduledAt, status, details, patientId: patient?.ids[0]?.val || mp.id, patientName: patient ? `${patient.fName} ${patient.lName}` : mp.name }];
        });
      })
    );
  const optionalEntries = getOptionalMedicationsForDate(todayKey, mediplans);
  const todayAdHocLogs = adHocHistory[todayKey] || [];
  const todaySubtitle = formatToday(now, lang, scheduledDoses.length);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <header className="mb-5 flex items-start justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{t.appName}</p>
          <h1 className="mt-1 text-4xl font-semibold tracking-tight" style={{ fontFamily: "Fraunces, serif" }}>{t.today}</h1>
          <p className="text-sm text-muted-foreground">{todaySubtitle}</p>
        </div>
        <button onClick={onToggleCompact} className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold">
          <CalendarDays className="mr-2 inline" size={16} />{compact ? t.daily : t.month}
        </button>
      </header>
      <div className={compact ? "flex min-h-0 flex-1 flex-col" : "flex-1 overflow-y-auto"}>
        {!compact ? (
          scheduledDoses.length === 0 && optionalEntries.length === 0 ? (
            <div className="rounded-[1.6rem] border border-dashed border-border bg-card/50 p-5 text-center">
              <p className="text-sm text-muted-foreground">{t.homeNoMediplan}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {periods.map((p) => {
                const doses = scheduledDoses.filter((dose) => dose.period === p);
                if (doses.length === 0) return null;
                const patientGroups = [...new Map(doses.map((dose) => [dose.patientId, { name: dose.patientName, doses: doses.filter((candidate) => candidate.patientId === dose.patientId) }])).values()];
                const showPatientDividers = patientGroups.length > 1;

                return (
                  <section key={p} className="rounded-[1.6rem] border border-border bg-card/75 p-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="font-mono text-sm uppercase tracking-[0.2em]">{t.periodLabels[p]}</h2>
                      <span className="text-xs text-muted-foreground">{periodTimes[p]}</span>
                    </div>
                    <div className="space-y-3">
                      {patientGroups.flatMap((group) => [
                        ...(showPatientDividers ? [<div key={`${p}-${group.name}`} className="flex items-center gap-2 pt-1"><span className="h-px flex-1 bg-border" /><span className="text-xs font-semibold text-muted-foreground">{group.name}</span><span className="h-px flex-1 bg-border" /></div>] : []),
                        ...group.doses.map((dose) => {
                        const isDone = dose.status === "taken" || dose.status === "delayed";
                        const isUpcoming = dose.status === "upcoming";
                        const takenState = now.getTime() - dose.scheduledAt.getTime() >= ONE_HOUR_MS ? "delayed" : "taken";
                        const rowClass = dose.status === "missed"
                          ? "border-red-200 bg-red-50"
                          : dose.status === "delayed"
                            ? "border-orange-200 bg-orange-50"
                            : isUpcoming
                              ? "border-border bg-[#fffdf8]/55 opacity-70"
                              : "border-border bg-[#fffdf8]";

                        return (
                          <div key={dose.id} className="flex items-center gap-3">
                            <button
                              onClick={() => onToggleDoseTaken(dose.id, takenState, dose.medicine.name)}
                              className={`grid size-7 place-items-center rounded-full border-2 ${isDone ? "border-primary bg-primary text-white" : dose.status === "missed" ? "border-red-500" : isUpcoming ? "border-border bg-secondary/70" : "border-accent"}`}
                            >
                              {isDone && <Check size={15} />}
                            </button>
                            <button onClick={() => { onSelectMedicine(dose.details); onOpenDialog("med"); }} className={`flex-1 rounded-2xl border p-3 text-left transition-colors ${rowClass}`}>
                              <div className="flex items-center justify-between gap-2">
                                <b className="min-w-0 truncate">{dose.medicine.name}</b>
                                <StatusBadge status={dose.status} lang={lang} />
                              </div>
                              <p className="text-sm text-muted-foreground">{dose.medicine.dose} - {dose.medicine.instructions}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{dose.mediplanName}</p>
                            </button>
                          </div>
                        );
                        }),
                      ])}
                    </div>
                  </section>
                );
              })}

              {optionalEntries.length > 0 && (
                <section className="rounded-[1.6rem] border border-primary/25 bg-card/85 p-4 shadow-sm">
                  <div className="mb-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-mono text-sm uppercase tracking-[0.2em] text-primary">{t.optionalSectionTitle}</h2>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                        {t.privatePersonLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t.optionalSectionSubtitle}</p>
                  </div>
                  <div className="space-y-3">
                    {optionalEntries.map((entry) => {
                      const logsForEntry = todayAdHocLogs.filter(
                        (log) => log.mediplanId === entry.mediplanId && log.medicationName.toLocaleLowerCase() === entry.medication.name.toLocaleLowerCase(),
                      );
                      return (
                        <div key={entry.id} className="rounded-2xl border border-border bg-[#fffdf8] p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <b className="truncate">{entry.medication.name}</b>
                                {logsForEntry.length > 0 && (
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    {t.loggedTodayCount(logsForEntry.length)}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {entry.medication.dose}
                                {entry.medication.instructions ? ` — ${entry.medication.instructions}` : ""}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {entry.mediplanName}
                                {entry.patientName && entry.patientName !== entry.mediplanName ? ` · ${entry.patientName}` : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onLogAdHocIntake(entry)}
                              className="flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-xs active:scale-95"
                            >
                              <Plus size={14} /> {t.logIntakeBtn}
                            </button>
                          </div>
                          {logsForEntry.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
                              {logsForEntry.map((log) => (
                                <button
                                  key={log.id}
                                  type="button"
                                  onClick={() => onRemoveAdHocIntake(todayKey, log.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2 py-1 font-mono text-[11px] text-foreground hover:bg-red-50 hover:text-red-700"
                                >
                                  <span>{log.time}</span>
                                  <X size={11} className="text-muted-foreground" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="shrink-0 rounded-[1.8rem] border border-border bg-card p-4">
              <div className="mb-4 flex items-center justify-between">
                <button aria-label={lang === "de" ? "Vorheriger Monat" : "Previous month"} onClick={() => moveMonth(-1)} className="grid size-9 place-items-center rounded-full hover:bg-secondary"><ChevronLeft size={18} /></button>
                <label className="relative cursor-pointer rounded-lg px-3 py-2 font-semibold hover:bg-secondary">
                  <span>{monthLabel}</span>
                  <input
                    type="month"
                    aria-label={lang === "de" ? "Monat und Jahr auswählen" : "Choose month and year"}
                    min="1900-01"
                    max="2100-12"
                    value={monthValue}
                    onChange={(event) => {
                      const [year, month] = event.target.value.split("-").map(Number);
                      if (year && month) setDisplayMonth(new Date(year, month - 1, 1));
                    }}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                  />
                </label>
                <button aria-label={lang === "de" ? "Nächster Monat" : "Next month"} onClick={() => moveMonth(1)} className="grid size-9 place-items-center rounded-full hover:bg-secondary"><ChevronRight size={18} /></button>
              </div>
              <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted-foreground">{t.calDays.split("").map((d, i) => <span key={i}>{d}</span>)}</div>
              <div className="mt-2 grid grid-cols-7 gap-2">
                {Array.from({ length: firstWeekday }, (_, index) => <span key={`empty-${index}`} />)}
                {days.map((d) => {
                  const date = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), d);
                  const isToday = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && d === now.getDate();
                  const isPast = date.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                  let c = "border-[#242822]";
                  if (isToday) {
                    c = "border-blue-500 bg-blue-50";
                  } else if (isPast) {
                    const status = getCalendarDayStatus(date.getFullYear(), date.getMonth(), d, mediplans, doseHistory, scheduleHistory);
                    c = status === "missed"
                      ? "border-red-500"
                      : status === "delayed"
                        ? "border-orange-500"
                        : status === "complete"
                          ? "border-emerald-500"
                          : "border-[#c8aa7b]";
                  }
                  const dayKey = calendarDateKey(date.getFullYear(), date.getMonth(), d);
                  const hasAdHocLogs = (adHocHistory[dayKey]?.length || 0) > 0;
                  return (
                    <button key={d} onClick={() => { onSelectDate(date); onOpenDialog("day"); }} className={`relative aspect-square rounded-xl border-2 bg-[#fffdf8] text-sm ${c}`}>
                      {d}
                      {hasAdHocLogs && (
                        <span className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <section className="flex min-h-0 flex-1 flex-col pt-1">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-mono text-sm uppercase tracking-[0.18em]">{t.holidayTitle}</h2>
                <button onClick={onNewHolidayPlan} aria-label={t.createPlan} className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground"><Plus size={18} /></button>
              </div>
              {holidayPlans.length === 0 ? (
                <button onClick={onNewHolidayPlan} className="w-full rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">{t.noHolidayPlans}</button>
              ) : (
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                  {holidayPlans.map((plan) => {
                    const packed = plan.items.filter((item) => item.packed).length;
                    return <button key={plan.id} onClick={() => onOpenHolidayPlan(plan)} className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-3 py-3 text-left"><Luggage size={18} className="shrink-0 text-primary" /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{plan.name}</b><span className="text-xs text-muted-foreground">{plan.dateMode === "duration" ? t.tripDuration(plan.durationDays || 1) : `${formatDate(plan.startDate)} - ${formatDate(plan.endDate)}`}</span></span><span className="text-xs font-semibold text-muted-foreground">{packed}/{plan.items.length}</span></button>;
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
