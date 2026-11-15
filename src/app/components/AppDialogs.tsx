import { Check, Clock3, Luggage, MoreVertical, Plus, Share2, Trash2, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { demoMediplanPresets, periodKeys, periods } from "../data";
import type { AdHocHistory, ChmedPatient, Dialog, HolidayPlan, Lang, Mediplan, MediplanMed, Medicine, Tab } from "../types";
import { T } from "../translations";
import { calendarDateKey, getCalendarDayStatus, getScheduledDosesForDate } from "../calendar-status";
import type { ScheduleHistory } from "../calendar-status";
import { isNonDaily, isOptionalMed, isOwnMediplan } from "../utils";
import { DialogShell } from "./DialogShell";
import { OrderDialog } from "./OrderDialog";
import { MediplanDetailsView, MediplanViewToggle } from "./MediplanDetailsView";
import type { MediplanViewMode } from "./MediplanDetailsView";
import { ScanMediplanDialog } from "./ScanMediplanDialog";
import { Toggle } from "./Toggle";
import { formatDate } from "../date-format";

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-1 rounded-2xl bg-secondary p-3">{value}</p>
    </div>
  );
}

function holidayDuration(startDate: string, endDate: string) {
  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const [endYear, endMonth, endDay] = endDate.split("-").map(Number);
  return Math.max(1, Math.round((Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(startYear, startMonth - 1, startDay)) / 86_400_000) + 1);
}

function holidayEndDate(startDate: string, duration: number) {
  const [year, month, day] = startDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + Math.max(1, duration) - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

interface AppDialogsProps {
  dialog: Dialog;
  lang: Lang;
  selected: Medicine;
  selectedDate: Date;
  mediplans: Mediplan[];
  doseHistory: Record<string, Record<string, "taken" | "delayed">>;
  scheduleHistory: ScheduleHistory;
  adHocHistory: AdHocHistory;
  onRemoveAdHocIntake: (dateKey: string, intakeId: string) => void;
  holidayPlans: HolidayPlan[];
  editingHolidayPlan: HolidayPlan | null;
  selectedHolidayPlan: HolidayPlan | null;
  holidayDateMode: "dates" | "duration";
  selectedMediplan: Mediplan | null;
  editingMediplan: Mediplan | null;
  onClose: () => void;
  onSetDialog: (dialog: Dialog) => void;
  onSetTab: (tab: Tab) => void;
  onSetMediplans: Dispatch<SetStateAction<Mediplan[]>>;
  onSetEditingMediplan: Dispatch<SetStateAction<Mediplan | null>>;
  onOpenEdit: (mp: Mediplan) => void;
  onHandlePrint: (mp: Mediplan) => void;
  onUpdateEditingMed: (idx: number, updates: Partial<MediplanMed>) => void;
  onAddEditingMed: () => void;
  onRemoveEditingMed: (idx: number) => void;
  onSaveMediplan: () => void;
  onAdjustStock: (medicineName: string, stock: number) => void;
  onNewHolidayPlan: () => void;
  onOpenHolidayPlan: (plan: HolidayPlan) => void;
  onEditHolidayPlan: (plan: HolidayPlan) => void;
  onUpdateHolidayPlan: (updates: Partial<HolidayPlan>) => void;
  onSaveHolidayPlan: () => void;
  onDeleteHolidayPlan: (id: string) => void;
  onToggleHolidayItemPacked: (planId: string, itemKey: string) => void;
  onSetHolidayDateMode: (mode: "dates" | "duration") => void;
  selectedOrderMedicineNames: string[];
  onOrderFinished: () => void;
  onImportScannedMediplan: (plan: Mediplan, options: { replaceSamePatient: boolean }) => void;
  onAddDemoMediplan?: (presetKey: string) => void;
  periodTimes?: Record<string, string>;
}

export function AppDialogs({
  dialog,
  lang,
  selected,
  selectedDate,
  mediplans,
  doseHistory,
  scheduleHistory,
  adHocHistory,
  onRemoveAdHocIntake,
  holidayPlans,
  editingHolidayPlan,
  selectedHolidayPlan,
  holidayDateMode,
  selectedMediplan,
  editingMediplan,
  onClose,
  onSetDialog,
  onSetTab,
  onSetMediplans,
  onSetEditingMediplan,
  onOpenEdit,
  onHandlePrint,
  onUpdateEditingMed,
  onAddEditingMed,
  onRemoveEditingMed,
  onSaveMediplan,
  onAdjustStock,
  onNewHolidayPlan,
  onOpenHolidayPlan,
  onEditHolidayPlan,
  onUpdateHolidayPlan,
  onSaveHolidayPlan,
  onDeleteHolidayPlan,
  onToggleHolidayItemPacked,
  onSetHolidayDateMode,
  selectedOrderMedicineNames,
  onOrderFinished,
  onImportScannedMediplan,
  onAddDemoMediplan,
  periodTimes,
}: AppDialogsProps) {
  const t = T[lang];
  const [holidayMenuOpen, setHolidayMenuOpen] = useState(false);
  const [holidayPreviewExpanded, setHolidayPreviewExpanded] = useState(false);
  const [mpViewMode, setMpViewMode] = useState<MediplanViewMode>("compact");
  const [focusedPatientField, setFocusedPatientField] = useState<"fName" | "lName" | null>(null);
  useEffect(() => {
    setHolidayPreviewExpanded(false);
  }, [editingHolidayPlan?.id]);
  useEffect(() => {
    setMpViewMode("compact");
  }, [selectedMediplan?.id, dialog]);

  if (dialog === "day") {
    const selectedDay = selectedDate.getDate();
    const locale = { de: "de-DE", en: "en-GB", fr: "fr-FR", it: "it-IT", es: "es-ES" }[lang];
    const selectedDateLabel = `${new Intl.DateTimeFormat(locale, { weekday: "long" }).format(selectedDate)}, ${formatDate(calendarDateKey(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDay))}`;
    const today = new Date();
    const selectedDateOnly = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const isToday = selectedDateOnly.getTime() === todayOnly.getTime();
    const isFuture = selectedDateOnly.getTime() > todayOnly.getTime();
    const dayStatus = isFuture
      ? "future"
      : isToday
        ? "today"
        : getCalendarDayStatus(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDay, mediplans, doseHistory, scheduleHistory);
    const summary = dayStatus === "today"
      ? t.dayToday
      : dayStatus === "no-plan"
        ? t.dayNoPlan
      : dayStatus === "missed"
        ? t.dayMissed
        : dayStatus === "delayed"
          ? t.dayDelayed
          : dayStatus === "complete"
            ? t.dayComplete
            : t.dayFuture;
    const adherenceClass = dayStatus === "missed"
      ? "bg-red-100 text-red-800"
      : dayStatus === "delayed"
        ? "bg-orange-100 text-orange-800"
        : dayStatus === "complete"
          ? "bg-emerald-100 text-emerald-800"
          : "bg-card text-muted-foreground";
    const adherenceLabel = dayStatus === "missed"
      ? t.adhMissed
      : dayStatus === "delayed"
        ? t.adhDelayed
        : dayStatus === "complete"
          ? t.adhComplete
          : dayStatus === "no-plan"
            ? t.adhNoPlan
            : t.adhPlanned;
    const selectedDateKey = calendarDateKey(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDay);
    const scheduledDoses = getScheduledDosesForDate(selectedDateKey, mediplans, scheduleHistory);
    const selectedDoseStates = doseHistory[selectedDateKey] || {};
    const dayAdHocLogs = adHocHistory[selectedDateKey] || [];
    return (
      <DialogShell onClose={onClose}>
        <div className="min-h-0 overflow-y-auto px-6 pb-6">
          <div className="space-y-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{selectedDate.getFullYear()}</p>
              <h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{selectedDateLabel}</h2>
              <p className="text-sm text-muted-foreground">{summary}</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-[0.2em]">{t.adherence}</span>
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${adherenceClass}`}>{adherenceLabel}</span>
              </div>
              {scheduledDoses.length === 0 ? (
                <p className="rounded-xl bg-card p-4 text-center text-sm text-muted-foreground">{t.dayNoMedication}</p>
              ) : scheduledDoses.map((dose) => {
                const state = selectedDoseStates[dose.id];
                const problem = !isFuture && !isToday && !state;
                const delay = state === "delayed";
                const taken = state === "taken";
                return (
                  <div key={dose.id} className="mt-2 flex items-center gap-3 rounded-xl bg-card p-3">
                    <span className={`grid size-7 place-items-center rounded-full ${problem ? "bg-red-100 text-red-700" : delay ? "bg-orange-100 text-orange-700" : taken ? "bg-emerald-100 text-emerald-700" : "bg-secondary text-muted-foreground"}`}>{problem ? "!" : delay ? "~" : taken ? <Check size={15} /> : <Clock3 size={15} />}</span>
                    <div className="min-w-0 flex-1"><b>{dose.medication.name}</b><p className="text-xs text-muted-foreground">{t.periodLabels[dose.period]} - {dose.medication.dose}</p><p className="truncate text-[11px] text-muted-foreground">{dose.mediplanName}</p></div>
                    <span className="text-xs font-semibold">{problem ? t.msMissed : delay ? t.msLate : taken ? t.msTaken : t.msPlanned}</span>
                  </div>
                );
              })}
            </div>
            {dayAdHocLogs.length > 0 && (
              <div className="rounded-2xl border border-primary/25 bg-secondary p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-[0.2em] text-primary">{t.optionalSectionTitle}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                    {t.loggedDayCount(dayAdHocLogs.length)}
                  </span>
                </div>
                <div className="space-y-2">
                  {dayAdHocLogs.map((log) => (
                    <div key={log.id} className="flex items-center gap-3 rounded-xl bg-card p-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                        <Check size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <b>{log.medicationName}</b>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{log.time}</span>
                          {log.dose ? ` · ${log.dose}` : ""}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">{log.mediplanName}</p>
                      </div>
                      {isToday && (
                        <button
                          type="button"
                          onClick={() => onRemoveAdHocIntake(selectedDateKey, log.id)}
                          className="grid size-7 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground hover:bg-red-50 hover:text-red-600"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <button onClick={onClose} className="w-full rounded-2xl bg-primary py-3 text-primary-foreground">{t.closeDay}</button>
          </div>
        </div>
      </DialogShell>
    );
  }

  if (dialog === "med") {
    return (
      <DialogShell onClose={onClose}>
        <div className="min-h-0 space-y-5 overflow-y-auto px-6 pb-6">
          <h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{selected.name}</h2>
          <table className="w-full overflow-hidden rounded-2xl text-center text-sm">
            <thead className="bg-secondary font-mono text-xs uppercase">
              <tr>{periods.map((p) => <th key={p} className="p-2">{t.periodLabels[p]}</th>)}</tr>
            </thead>
            <tbody>
              <tr>{periods.map((p) => <td key={p} className="border border-border p-3">{selected.times.includes(p) ? <Check className="mx-auto text-primary" /> : "-"}</td>)}</tr>
            </tbody>
          </table>
          <Info label={t.lStart} value={t.startDate} />
          <Info label={t.lEnd} value={t.openEnded} />
          <Info label={t.lInstr} value={selected.instructions || t.instr[selected.name] || ""} />
          <Info label={t.lReason} value={selected.reason || t.reason[selected.name] || ""} />
          <Info label={t.lPrescribed} value={selected.prescriber} />
          <button onClick={onClose} className="w-full rounded-2xl bg-primary py-3 text-primary-foreground">{t.close}</button>
        </div>
      </DialogShell>
    );
  }

  if (dialog === "holiday") {
    return (
      <DialogShell onClose={onClose}>
        <div className="min-h-0 overflow-y-auto px-6 pb-6">
          <div className="flex items-center justify-between gap-3"><h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{t.holidayTitle}</h2><button onClick={onNewHolidayPlan} aria-label={t.createPlan} className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"><Plus size={19} /></button></div>
          {holidayPlans.length === 0 ? (
            <p className="my-5 rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">{t.noHolidayPlans}</p>
          ) : (
            <div className="my-4 space-y-3">
              {holidayPlans.map((plan) => (
                <div key={plan.id} className="flex items-center gap-3 rounded-2xl border border-border bg-[#fffdf8] p-3">
                  <button onClick={() => onOpenHolidayPlan(plan)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <Luggage className="shrink-0 text-primary" />
                    <span className="min-w-0 flex-1"><b className="block truncate">{plan.name}</b><span className="text-xs text-muted-foreground">{plan.dateMode === "duration" ? t.tripDuration(plan.durationDays || holidayDuration(plan.startDate, plan.endDate)) : `${formatDate(plan.startDate)} - ${formatDate(plan.endDate)}`} · {plan.items.filter((item) => item.packed).length}/{plan.items.length} {t.packed}</span></span>
                  </button>
                  <button aria-label={t.deleteBtn} onClick={() => onDeleteHolidayPlan(plan.id)} className="grid size-9 shrink-0 place-items-center rounded-xl text-destructive hover:bg-red-50"><Trash2 size={17} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogShell>
    );
  }

  if (dialog === "holiday-view" && selectedHolidayPlan) {
    const packedCount = selectedHolidayPlan.items.filter((item) => item.packed).length;
    return (
      <DialogShell onClose={onClose}>
        <div className="min-h-0 overflow-y-auto px-6 pb-6 pt-3">
          <div className="relative">
            <div className="mb-2 flex items-center justify-between gap-3"><p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.holidayPlan}</p><button onClick={() => setHolidayMenuOpen((open) => !open)} aria-label={t.moreActions} className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary"><MoreVertical size={18} /></button></div>
            <h2 className="truncate text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{selectedHolidayPlan.name}</h2><p className="mt-1 text-sm text-muted-foreground">{selectedHolidayPlan.dateMode === "duration" ? t.tripDuration(selectedHolidayPlan.durationDays || holidayDuration(selectedHolidayPlan.startDate, selectedHolidayPlan.endDate)) : `${formatDate(selectedHolidayPlan.startDate)} - ${formatDate(selectedHolidayPlan.endDate)}`}{selectedHolidayPlan.bufferDays > 0 ? ` · +${selectedHolidayPlan.bufferDays} ${t.bufferShort}` : ""}</p>
            {holidayMenuOpen && <div className="absolute right-0 top-11 z-10 w-40 overflow-hidden rounded-xl border border-border bg-card shadow-xl"><button onClick={() => { setHolidayMenuOpen(false); onEditHolidayPlan(selectedHolidayPlan); }} className="w-full px-4 py-3 text-left text-sm hover:bg-secondary">{t.editBtn}</button><button onClick={() => { setHolidayMenuOpen(false); onDeleteHolidayPlan(selectedHolidayPlan.id); }} className="w-full border-t border-border px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50">{t.deleteBtn}</button></div>}
          </div>
          <div className="my-4 flex items-center justify-between rounded-xl bg-secondary px-4 py-3"><span className="text-sm font-semibold">{t.packingProgress}</span><span className="font-mono text-sm">{packedCount}/{selectedHolidayPlan.items.length}</span></div>
          {selectedHolidayPlan.items.length === 0 ? <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{t.noHolidayMedication}</p> : <div className="space-y-2">{selectedHolidayPlan.items.map((item) => <div key={item.key} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"><button onClick={() => onToggleHolidayItemPacked(selectedHolidayPlan.id, item.key)} aria-label={item.packed ? t.markUnpacked : t.markPacked} className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${item.packed ? "border-primary bg-primary text-white" : "border-border bg-secondary"}`}>{item.packed && <Check size={16} />}</button><div className="min-w-0 flex-1"><b className="block truncate">{item.medicationName}</b><span className="block text-xs text-muted-foreground">{item.dose} · {item.mediplanName}</span></div><span className="font-mono text-sm">{item.administrations}×</span></div>)}</div>}
        </div>
      </DialogShell>
    );
  }

  if (dialog === "plan" && editingHolidayPlan) {
    const invalidDates = editingHolidayPlan.endDate < editingHolidayPlan.startDate;
    const duration = holidayDuration(editingHolidayPlan.startDate, editingHolidayPlan.endDate);
    const isExistingPlan = holidayPlans.some((plan) => plan.id === editingHolidayPlan.id);
    return (
      <DialogShell onClose={onClose}>
        <div className="min-h-0 space-y-4 overflow-y-auto px-6 pb-6">
          <h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{t.packlistTitle}</h2>
          <input aria-label={t.holidayName} value={editingHolidayPlan.name} onChange={(event) => onUpdateHolidayPlan({ name: event.target.value })} className="w-full rounded-xl bg-input-background px-4 py-3" />
          <div className="grid grid-cols-2 rounded-xl bg-secondary p-1"><button onClick={() => onSetHolidayDateMode("dates")} className={`rounded-lg py-2 text-sm font-semibold ${holidayDateMode === "dates" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{t.chooseDates}</button><button onClick={() => onSetHolidayDateMode("duration")} className={`rounded-lg py-2 text-sm font-semibold ${holidayDateMode === "duration" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{t.chooseDuration}</button></div>
          {holidayDateMode === "dates" ? <div className="grid grid-cols-2 gap-2"><label className="text-xs text-muted-foreground">{t.holidayStart}<input type="date" value={editingHolidayPlan.startDate} onChange={(event) => onUpdateHolidayPlan({ startDate: event.target.value })} className="mt-1 w-full rounded-xl bg-input-background px-3 py-3 text-foreground" /></label><label className="text-xs text-muted-foreground">{t.holidayEnd}<input type="date" value={editingHolidayPlan.endDate} onChange={(event) => onUpdateHolidayPlan({ endDate: event.target.value })} className="mt-1 w-full rounded-xl bg-input-background px-3 py-3 text-foreground" /></label></div> : <label className="block text-xs text-muted-foreground">{t.durationDays}<input type="number" inputMode="numeric" min="1" max="365" value={duration} onChange={(event) => onUpdateHolidayPlan({ endDate: holidayEndDate(editingHolidayPlan.startDate, Number(event.target.value)) })} className="mt-1 w-full rounded-xl bg-input-background px-3 py-3 text-foreground" /></label>}
          <label className="flex items-center justify-between gap-3 rounded-xl bg-secondary px-4 py-3"><span><b className="block text-sm">{t.bufferDays}</b><span className="text-xs text-muted-foreground">{t.bufferDaysHint}</span></span><input type="number" inputMode="numeric" min="0" max="14" value={editingHolidayPlan.bufferDays} onChange={(event) => onUpdateHolidayPlan({ bufferDays: Math.min(14, Math.max(0, Number(event.target.value))) })} className="w-20 rounded-lg bg-card px-3 py-2 text-center" /></label>
          {invalidDates ? <p className="text-sm text-red-600">{t.invalidHolidayDates}</p> : editingHolidayPlan.items.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{t.noHolidayMedication}</p> : (
            <div className="space-y-2 rounded-2xl bg-secondary p-3">
              {(holidayPreviewExpanded ? editingHolidayPlan.items : editingHolidayPlan.items.slice(0, 3)).map((item) => <div key={item.key} className="flex items-center gap-3 rounded-xl bg-card p-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold">{item.administrations}×</span><span className="min-w-0 flex-1"><b className="block truncate">{item.medicationName}</b><span className="block text-xs text-muted-foreground">{item.dose} · {item.mediplanName}</span></span></div>)}
              {editingHolidayPlan.items.length > 3 && <button onClick={() => setHolidayPreviewExpanded((expanded) => !expanded)} className="w-full rounded-xl py-2 text-sm font-semibold text-primary">{holidayPreviewExpanded ? t.showLess : t.showAllMedication(editingHolidayPlan.items.length)}</button>}
            </div>
          )}
          <div className="flex gap-2"><button onClick={() => onSetDialog(isExistingPlan ? "holiday-view" : null)} className="flex-1 rounded-2xl border border-border py-3">{t.cancel}</button><button disabled={invalidDates || !editingHolidayPlan.name.trim()} onClick={onSaveHolidayPlan} className="flex-1 rounded-2xl bg-primary py-3 text-primary-foreground disabled:opacity-40">{t.save}</button></div>
        </div>
      </DialogShell>
    );
  }

  if (dialog === "stock") {
    return (
      <DialogShell onClose={onClose}>
        <div className="min-h-0 overflow-y-auto px-6 pb-6 text-center">
          <h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{selected.name}</h2>
          <p className="text-muted-foreground">{t.adjustStock}</p>
          <div className="my-8 flex items-center justify-center gap-5"><button aria-label={t.decreaseStock} onClick={() => onAdjustStock(selected.name, selected.stock - 1)} className="grid size-14 place-items-center rounded-full bg-secondary text-3xl">-</button><input aria-label={t.stockAmount} type="number" inputMode="decimal" min="0" step="1" value={selected.stock} onChange={(event) => onAdjustStock(selected.name, Number(event.target.value))} className="w-28 rounded-xl border border-border bg-input-background px-2 py-3 text-center font-mono text-4xl outline-none focus:border-primary" /><button aria-label={t.increaseStock} onClick={() => onAdjustStock(selected.name, selected.stock + 1)} className="grid size-14 place-items-center rounded-full bg-primary text-3xl text-white">+</button></div>
          <button onClick={onClose} className="w-full rounded-2xl bg-primary py-3 text-primary-foreground">{t.done}</button>
        </div>
      </DialogShell>
    );
  }

  if (dialog === "order") {
    return <OrderDialog lang={lang} mediplans={mediplans} selectedMedicineNames={selectedOrderMedicineNames} onClose={onClose} onOrdered={onOrderFinished} />;
  }

  if (dialog === "scan") {
    return (
      <ScanMediplanDialog
        lang={lang}
        mediplans={mediplans}
        periodTimes={periodTimes}
        onClose={onClose}
        onImportMediplan={(plan, options) => {
          onImportScannedMediplan(plan, options);
          onClose();
          onSetTab(plan.isActive ? "home" : "settings");
        }}
      />
    );
  }

  if (dialog === "mp-view" && selectedMediplan) {
    return (
      <DialogShell onClose={onClose}>
        <div className="shrink-0 space-y-2.5 px-6 pb-2">
          <div>
            <h2 className="text-2xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{selectedMediplan.name}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.importedOn} {formatDate(selectedMediplan.importedAt)} - {t.medCount(selectedMediplan.medications.length)}</p>
          </div>
          <MediplanViewToggle mode={mpViewMode} onChange={setMpViewMode} lang={lang} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6">
          <MediplanDetailsView
            plan={selectedMediplan}
            lang={lang}
            mode={mpViewMode}
            compactVariant="cards"
          />
        </div>
        <div className="shrink-0 flex gap-2 px-6 pb-6 pt-3">
          <button onClick={onClose} className="flex-1 rounded-2xl border border-border py-2.5 text-sm">{t.close}</button>
          <button onClick={() => onOpenEdit(selectedMediplan)} className="flex-1 rounded-2xl bg-secondary py-2.5 text-sm">{t.editBtn}</button>
          <button onClick={() => onHandlePrint(selectedMediplan)} className="flex-1 rounded-2xl bg-primary py-2.5 text-sm text-primary-foreground flex items-center justify-center gap-1.5"><Share2 size={14} />{t.printMpBtn}</button>
        </div>
      </DialogShell>
    );
  }

  if (dialog === "mp-edit" && editingMediplan) {
    const ownPlan = isOwnMediplan(editingMediplan);
    const patient = editingMediplan.chmed?.patient || {
      fName: "",
      lName: "",
      bdt: "",
      gender: 3 as const,
      lng: lang,
      ids: [{ type: 2 as const, val: `private-${editingMediplan.id}`, sId: "urn:digimed:private-patient" }],
    };
    const updatePatient = (updates: Partial<ChmedPatient>) => {
      onSetEditingMediplan((mp) => {
        if (!mp) return null;
        const nextPatient: ChmedPatient = {
          ...(mp.chmed?.patient || patient),
          ...updates,
        };
        const slug = `${nextPatient.fName}-${nextPatient.lName}-${nextPatient.bdt}`
          .trim()
          .toLocaleLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, "-");
        if (slug && slug !== "--") {
          nextPatient.ids = [{ type: 2, val: `patient-${slug}`, sId: "urn:digimed:private-patient" }];
        }
        return {
          ...mp,
          chmed: {
            author: mp.chmed?.author || 2,
            documentCreatedAt: mp.chmed?.documentCreatedAt || new Date().toISOString(),
            ...mp.chmed,
            patient: nextPatient,
          },
        };
      });
    };

    const existingPatients = Array.from(
      new Map(
        mediplans
          .filter((mp) => mp.chmed?.patient && (mp.chmed.patient.fName || mp.chmed.patient.lName))
          .map((mp) => {
            const p = mp.chmed!.patient;
            const key = `${p.fName.toLowerCase()}|${p.lName.toLowerCase()}|${p.bdt}`;
            return [key, p] as const;
          }),
      ).values(),
    );

    const quickExamples = [
      { name: "Ibuprofen", dose: "400 mg", reason: lang === "de" ? "Kopfschmerzen" : "Headache", includeInCabinet: true },
      { name: "Melatonin", dose: "2 mg", reason: lang === "de" ? "Schlafhilfe" : "Sleep aid", includeInCabinet: true },
      { name: "Cannabis", dose: "1 Einnahme", reason: lang === "de" ? "Eigenes Tracking" : "Personal tracking", includeInCabinet: false },
      { name: lang === "de" ? "Zigarette" : "Cigarette", dose: "1 Stk.", reason: lang === "de" ? "Nikotin-Tracking" : "Nicotine tracking", includeInCabinet: false },
      { name: lang === "de" ? "Alkohol" : "Alcohol", dose: "1 Glas", reason: lang === "de" ? "Konsum-Tracking" : "Intake tracking", includeInCabinet: false },
    ];

    const addQuickExample = (example: (typeof quickExamples)[number]) => {
      onSetEditingMediplan((mp) => {
        if (!mp) return null;
        const newMed: MediplanMed = {
          name: example.name,
          dose: example.dose,
          morning: false,
          noon: false,
          evening: false,
          night: false,
          instructions: "",
          reason: example.reason,
          prescriber: t.privatePersonLabel,
          trackingMode: "optional",
          includeInCabinet: example.includeInCabinet,
          chmed: {
            id: example.name,
            idType: 1,
            autoMed: true,
            inReserve: true,
            unit: "Stk",
            amount: 1,
          },
        };
        const hasSingleBlank =
          mp.medications.length === 1 && !mp.medications[0].name.trim() && !mp.medications[0].dose.trim();
        return {
          ...mp,
          medications: hasSingleBlank ? [newMed] : [...mp.medications, newMed],
        };
      });
    };

    return (
      <DialogShell onClose={onClose}>
        <div className="shrink-0 px-6 pb-2">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>
              {ownPlan ? t.ownMpTitle : t.editMpTitle}
            </h2>
            {ownPlan && (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-800">
                {t.publisherLabel}: {t.privatePersonLabel}
              </span>
            )}
          </div>
          <input value={editingMediplan.name} onChange={(e) => onSetEditingMediplan((mp) => mp ? { ...mp, name: e.target.value } : null)} className="w-full rounded-xl bg-input-background px-3 py-2 text-sm" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6">
          <div className="space-y-3 py-3">
            {ownPlan && (
              <div className="space-y-2.5 rounded-2xl border border-primary/25 bg-secondary/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-primary font-semibold">
                    <User size={13} /> {t.chmedPatientSection}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{t.privatePersonLabel}</span>
                </div>
                {existingPatients.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] text-muted-foreground">{t.quickFillPatient}:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {existingPatients.map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => updatePatient({ fName: p.fName, lName: p.lName, bdt: p.bdt, gender: p.gender })}
                          className="rounded-lg border border-border bg-card px-2 py-1 text-[11px] font-medium hover:border-primary"
                        >
                          {p.fName} {p.lName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={patient.fName}
                    onFocus={() => setFocusedPatientField("fName")}
                    onChange={(e) => updatePatient({ fName: e.target.value })}
                    placeholder={t.firstName}
                    className="rounded-xl bg-card px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={patient.lName}
                    onFocus={() => setFocusedPatientField("lName")}
                    onChange={(e) => updatePatient({ lName: e.target.value })}
                    placeholder={t.lastName}
                    className="rounded-xl bg-card px-3 py-2 text-sm"
                  />
                </div>
                {focusedPatientField && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {["ä", "ö", "ü", "Ä", "Ö", "Ü", "ß", "é", "è", "à"].map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() =>
                          updatePatient({
                            [focusedPatientField]: `${patient[focusedPatientField] || ""}${ch}`,
                          })
                        }
                        className="rounded-lg border border-border bg-card px-2 py-1 font-mono text-xs font-semibold text-foreground shadow-2xs active:bg-primary active:text-primary-foreground"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    aria-label={t.birthDate}
                    value={patient.bdt}
                    onChange={(e) => updatePatient({ bdt: e.target.value })}
                    className="rounded-xl bg-card px-3 py-2 text-sm"
                  />
                  <select
                    aria-label={t.chmedGender}
                    value={patient.gender}
                    onChange={(e) => updatePatient({ gender: Number(e.target.value) as 1 | 2 | 3 })}
                    className="rounded-xl bg-card px-3 py-2 text-sm"
                  >
                    <option value={2}>{t.chmedGenderFemale}</option>
                    <option value={1}>{t.chmedGenderMale}</option>
                    <option value={3}>{t.chmedGenderOther}</option>
                  </select>
                </div>
              </div>
            )}

            {ownPlan && (
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{t.quickAddSuggestions}</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickExamples.map((ex) => (
                    <button
                      key={ex.name}
                      type="button"
                      onClick={() => addQuickExample(ex)}
                      className="rounded-xl border border-border bg-card px-2.5 py-1 text-xs hover:border-primary/50 hover:bg-secondary"
                    >
                      + {ex.name} <span className="text-muted-foreground">({ex.dose})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {editingMediplan.medications.map((med, idx) => {
              const optional = isOptionalMed(med);
              const cabinetEnabled = optional
                ? Boolean(med.includeInCabinet)
                : med.includeInCabinet !== false;
              return (
                <div key={idx} className="space-y-2.5 rounded-2xl border border-border bg-secondary p-3">
                  <div className="flex gap-2">
                    <input value={med.name} onChange={(e) => onUpdateEditingMed(idx, { name: e.target.value })} placeholder={t.mpMedName} className="min-w-0 flex-1 rounded-xl bg-card px-3 py-2 text-sm font-medium" />
                    <button onClick={() => onRemoveEditingMed(idx)} className="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-red-500"><Trash2 size={14} /></button>
                  </div>
                  <input value={med.dose} onChange={(e) => onUpdateEditingMed(idx, { dose: e.target.value })} placeholder={t.mpDoseLabel} className="w-full rounded-xl bg-card px-3 py-2 text-sm" />

                  <div className="grid grid-cols-2 rounded-xl bg-card p-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateEditingMed(idx, {
                          trackingMode: "optional",
                          morning: false,
                          noon: false,
                          evening: false,
                          night: false,
                          includeInCabinet: med.includeInCabinet ?? false,
                          chmed: { ...(med.chmed || { id: med.name, idType: 1, autoMed: true, unit: "Stk", amount: 1 }), inReserve: true },
                        })
                      }
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                        optional ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground"
                      }`}
                    >
                      {t.trackingModeOptional}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateEditingMed(idx, {
                          trackingMode: "mandatory",
                          includeInCabinet: med.includeInCabinet ?? true,
                          chmed: { ...(med.chmed || { id: med.name, idType: 1, autoMed: false, unit: "Stk", amount: 1 }), inReserve: false },
                        })
                      }
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                        !optional ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground"
                      }`}
                    >
                      {t.trackingModeMandatory}
                    </button>
                  </div>

                  {optional ? (
                    <p className="rounded-xl bg-amber-50/90 px-3 py-2 text-[11px] text-amber-900">
                      {t.optionalTrackingHint}
                    </p>
                  ) : (
                    <>
                      <div className="flex gap-1.5">
                        {periodKeys.map((key, i) => (
                          <button key={key} onClick={() => onUpdateEditingMed(idx, { [key]: !med[key] })} className={`flex-1 rounded-xl py-2 text-[11px] font-semibold transition-colors ${med[key] ? "bg-primary text-white" : "bg-card text-muted-foreground"}`}>
                            {t.periodLabels[periods[i]].charAt(0)}
                          </button>
                        ))}
                      </div>
                      {isNonDaily(med) && <p className="text-[11px] text-orange-600 italic">{t.nonDailyNote}</p>}
                    </>
                  )}

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground">{t.includeInCabinetLabel}</p>
                      <p className="text-[11px] text-muted-foreground">{t.includeInCabinetHint}</p>
                    </div>
                    <Toggle
                      on={cabinetEnabled}
                      onToggle={() => onUpdateEditingMed(idx, { includeInCabinet: !cabinetEnabled })}
                    />
                  </div>

                  <input value={med.reason || ""} onChange={(e) => onUpdateEditingMed(idx, { reason: e.target.value })} placeholder={t.mpReasonLabel} className="w-full rounded-xl bg-card px-3 py-2 text-sm" />
                  <input value={med.instructions} onChange={(e) => onUpdateEditingMed(idx, { instructions: e.target.value })} placeholder={t.mpInstrLabel} className="w-full rounded-xl bg-card px-3 py-2 text-sm" />
                </div>
              );
            })}
            <button onClick={onAddEditingMed} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-3 text-sm text-muted-foreground">
              <Plus size={16} /> {t.mpAddMed}
            </button>
          </div>
        </div>
        <div className="shrink-0 flex gap-2 px-6 pb-6 pt-3">
          <button onClick={onClose} className="flex-1 rounded-2xl border border-border py-2.5 text-sm">{t.cancel}</button>
          <button onClick={onSaveMediplan} className="flex-1 rounded-2xl bg-primary py-2.5 text-sm text-primary-foreground">{t.save}</button>
        </div>
      </DialogShell>
    );
  }

  if (dialog === "demo-picker") {
    return (
      <DialogShell onClose={onClose}>
        <div className="shrink-0 px-6 pb-3">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">{t.debugSection}</p>
          <h2 className="mt-1 text-2xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>
            {t.demoPickerTitle}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t.demoPickerSubtitle}</p>
        </div>
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-6 py-2">
          {demoMediplanPresets.map((preset) => {
            const patient = preset.plan.chmed?.patient;
            const birthLabel = patient?.bdt ? formatDate(patient.bdt) : "";
            const subtitle = preset.subtitle[lang as "de" | "en" | "fr"] || preset.subtitle.en;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => onAddDemoMediplan?.(preset.key)}
                className="w-full rounded-2xl border border-border bg-secondary/70 p-4 text-left transition-colors hover:border-primary/50 hover:bg-secondary"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">{preset.patientLabel}</p>
                    <p className="text-xs text-muted-foreground">
                      {subtitle}
                      {birthLabel ? ` · *${birthLabel}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                    {preset.plan.medications.length} Med.
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {preset.plan.medications.map((med) => (
                    <span
                      key={med.name}
                      className="rounded-lg bg-card px-2 py-1 text-[11px] text-foreground shadow-xs"
                    >
                      {med.name} <span className="text-muted-foreground">({med.dose})</span>
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
        <div className="shrink-0 px-6 pb-6 pt-3">
          <button onClick={onClose} className="w-full rounded-2xl border border-border py-2.5 text-sm">
            {t.cancel}
          </button>
        </div>
      </DialogShell>
    );
  }

  return null;
}
