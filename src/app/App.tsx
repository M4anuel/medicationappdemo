import { useMemo, useRef, useState, useEffect } from "react";
import type { MouseEvent } from "react";
import { Eye, Pencil, Share2, ShoppingCart, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import type { AdHocHistory, Dialog, DoseTakenState, HolidayPlan, Lang, Mediplan, MediplanMed, Medicine, NotifPrefs, Tab } from "./types";
import { demoMediplanPresets, initialMediplans, meds, periods } from "./data";
import { storageService } from "./storage-service";
import { T } from "./translations";
import { shareMediplanPdf } from "./mediplan-pdf";
import { HomeTab } from "./components/HomeTab";
import { CabinetTab } from "./components/CabinetTab";
import { SettingsTab } from "./components/SettingsTab";
import { BottomNav } from "./components/BottomNav";
import { AppDialogs } from "./components/AppDialogs";
import { archivePastSchedules, getScheduledDosesForDate } from "./calendar-status";
import type { OptionalMedicationEntry, ScheduleHistory } from "./calendar-status";
import { activatePlan, deactivatePlan, getDeactivationCutoffPeriod, getFirstActivePeriodForToday, isPlanActiveOn } from "./mediplan-activity";
import { calculateHolidayItems } from "./holiday-planning";
import { patientProfileId } from "./ordering";
import { isOptionalMed, isOwnMediplan } from "./utils";

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [compact, setCompact] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selected, setSelected] = useState<Medicine>(meds[0]);
  const [cabinetMedicines, setCabinetMedicines] = useState<Medicine[]>(() => storageService.getCabinet(meds));
  const [selectedMediplan, setSelectedMediplan] = useState<Mediplan | null>(null);
  const [editingMediplan, setEditingMediplan] = useState<Mediplan | null>(null);
  const [mediplans, setMediplans] = useState<Mediplan[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [orderMode, setOrderMode] = useState(false);
  const [selectedOrderMedicines, setSelectedOrderMedicines] = useState<string[]>([]);
  const [sort, setSort] = useState("days");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [lang, setLang] = useState<Lang>(() => storageService.getLanguage());
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({
    enabled: false,
    timing: "at",
    minBefore: 15,
    minAfter: 30,
    missedAlert: true,
    times: { Morning: "07:30", Noon: "12:00", Evening: "18:30", Night: "22:00" },
  });
  const [doseHistory, setDoseHistory] = useState<Record<string, Record<string, DoseTakenState>>>(() => storageService.getDoseHistory());
  const [scheduleHistory, setScheduleHistory] = useState<ScheduleHistory>(() => storageService.getScheduleHistory());
  const [adHocHistory, setAdHocHistory] = useState<AdHocHistory>(() => storageService.getAdHocHistory());
  const [holidayPlans, setHolidayPlans] = useState<HolidayPlan[]>(() => storageService.getHolidayPlans());
  const [editingHolidayPlan, setEditingHolidayPlan] = useState<HolidayPlan | null>(null);
  const [selectedHolidayPlanId, setSelectedHolidayPlanId] = useState<string | null>(null);
  const [holidayDateMode, setHolidayDateMode] = useState<"dates" | "duration">("dates");
  const [menuState, setMenuState] = useState<{ id: string; top: number } | null>(null);
  const deductedDoseKeysRef = useRef<Set<string>>(new Set());
  const phoneFrameRef = useRef<HTMLDivElement>(null);

  const t = T[lang];
  const cabinet = useMemo(() => [...cabinetMedicines].sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "amount" ? a.stock - b.stock : a.stock / a.daily - b.stock / b.daily), [cabinetMedicines, sort]);
  const close = () => setDialog(null);

  useEffect(() => storageService.saveLanguage(lang), [lang]);

  const setNotif = <K extends keyof NotifPrefs>(key: K, val: NotifPrefs[K]) => setNotifPrefs((p) => ({ ...p, [key]: val }));
  const setPeriodTime = (period: string, time: string) => setNotifPrefs((p) => ({ ...p, times: { ...p.times, [period]: time } }));
  const adjustCabinetStock = (medicineName: string, nextStock: number) => {
    const stock = Math.max(0, nextStock);
    setCabinetMedicines((current) => current.map((medicine) => medicine.name === medicineName ? { ...medicine, stock } : medicine));
    setSelected((current) => current.name === medicineName ? { ...current, stock } : current);
  };

  const toggleDoseTaken = (id: string, takenState: DoseTakenState, medicineName: string) => {
    const todayKey = localDateKey(new Date());
    const wasTaken = Boolean(doseHistory[todayKey]?.[id]);
    if (wasTaken && !window.confirm(t.confirmUntake(medicineName))) return;
    const doseTrackKey = `${todayKey}|${id}`;
    const targetName = medicineName.trim().toLocaleLowerCase();
    const cabinetEntry = cabinetMedicines.find((m) => m.name.trim().toLocaleLowerCase() === targetName);

    setDoseHistory((previousHistory) => {
      const todayStates = { ...(previousHistory[todayKey] || {}) };
      if (wasTaken) delete todayStates[id];
      else todayStates[id] = takenState;
      return { ...previousHistory, [todayKey]: todayStates };
    });

    if (!wasTaken) {
      if (cabinetEntry && cabinetEntry.stock > 0) {
        deductedDoseKeysRef.current.add(doseTrackKey);
        setCabinetMedicines((current) =>
          current.map((medicine) =>
            medicine.name.trim().toLocaleLowerCase() === targetName
              ? { ...medicine, stock: Math.max(0, medicine.stock - 1) }
              : medicine,
          ),
        );
      } else {
        deductedDoseKeysRef.current.delete(doseTrackKey);
      }
    } else if (deductedDoseKeysRef.current.has(doseTrackKey)) {
      deductedDoseKeysRef.current.delete(doseTrackKey);
      setCabinetMedicines((current) =>
        current.map((medicine) =>
          medicine.name.trim().toLocaleLowerCase() === targetName
            ? { ...medicine, stock: medicine.stock + 1 }
            : medicine,
        ),
      );
    }
  };

  const logAdHocIntake = (entry: OptionalMedicationEntry) => {
    const now = new Date();
    const todayKey = localDateKey(now);
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const targetName = entry.medication.name.trim().toLocaleLowerCase();
    const cabinetEntry = cabinetMedicines.find((m) => m.name.trim().toLocaleLowerCase() === targetName);
    const canDeductStock = Boolean(cabinetEntry && cabinetEntry.stock > 0);
    const intake = {
      id: `adhoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mediplanId: entry.mediplanId,
      mediplanName: entry.mediplanName,
      medicationName: entry.medication.name,
      dose: entry.medication.dose,
      time,
      createdAt: now.toISOString(),
      stockDeducted: canDeductStock,
    };
    setAdHocHistory((previous) => ({
      ...previous,
      [todayKey]: [...(previous[todayKey] || []), intake],
    }));
    if (canDeductStock) {
      setCabinetMedicines((current) =>
        current.map((medicine) =>
          medicine.name.trim().toLocaleLowerCase() === targetName
            ? { ...medicine, stock: Math.max(0, medicine.stock - 1) }
            : medicine,
        ),
      );
    }
  };

  const removeAdHocIntake = (dateKey: string, intakeId: string) => {
    const targetLog = (adHocHistory[dateKey] || []).find((item) => item.id === intakeId);
    if (!targetLog) return;
    setAdHocHistory((previous) => {
      const remaining = (previous[dateKey] || []).filter((item) => item.id !== intakeId);
      const next = { ...previous };
      if (remaining.length > 0) next[dateKey] = remaining;
      else delete next[dateKey];
      return next;
    });
    if (targetLog.stockDeducted) {
      const targetName = targetLog.medicationName.trim().toLocaleLowerCase();
      setCabinetMedicines((current) =>
        current.map((medicine) =>
          medicine.name.trim().toLocaleLowerCase() === targetName
            ? { ...medicine, stock: medicine.stock + 1 }
            : medicine,
        ),
      );
    }
  };

  const toggleMpActive = (id: string) => {
    const today = new Date();
    const todayKey = localDateKey(today);
    const todayDoseStates = doseHistory[todayKey] || {};
    setMediplans((previousPlans) => {
      const selectedPlan = previousPlans.find((plan) => plan.id === id);
      if (!selectedPlan) return previousPlans;
      if (selectedPlan.isActive) {
        const cutoff = getDeactivationCutoffPeriod(selectedPlan, todayDoseStates);
        return previousPlans.map((plan) => plan.id === id ? deactivatePlan(plan, todayKey, cutoff) : plan);
      }

      const todayWindow = getFirstActivePeriodForToday(notifPrefs.times, today);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const activateDate = todayWindow.startTomorrow ? localDateKey(tomorrow) : todayKey;
      const activated = activatePlan(
        { ...selectedPlan, activationType: "manual" },
        activateDate,
        todayWindow.startTomorrow ? undefined : todayWindow.fromPeriod,
      );
      const targetPatient = patientProfileId(activated);
      return previousPlans.map((plan) => {
        if (plan.id === id) return activated;
        if (
          activated.planKind === "replacement" &&
          plan.isActive &&
          plan.planKind === "replacement" &&
          patientProfileId(plan) === targetPatient
        ) {
          const cutoff = getDeactivationCutoffPeriod(plan, todayDoseStates);
          return deactivatePlan(plan, todayKey, cutoff);
        }
        return plan;
      });
    });
  };

  const importScannedMediplan = (plan: Mediplan, options: { replaceSamePatient: boolean }) => {
    setScheduleHistory((history) => archivePastSchedules(mediplans, history));
    const targetPatient = patientProfileId(plan);
    const todayKey = localDateKey(new Date());
    const todayDoseStates = doseHistory[todayKey] || {};
    const deactivateAt = plan.activeFrom || todayKey;
    setMediplans((previousPlans) => [
      plan,
      ...previousPlans.map((existing) => {
        if (
          options.replaceSamePatient &&
          existing.isActive &&
          existing.planKind === "replacement" &&
          patientProfileId(existing) === targetPatient
        ) {
          const cutoff = deactivateAt === todayKey ? getDeactivationCutoffPeriod(existing, todayDoseStates) : undefined;
          return deactivatePlan(existing, deactivateAt, cutoff);
        }
        return existing;
      }),
    ]);
  };

  const addDemoMediplan = (presetKey = "doris") => {
    const preset = demoMediplanPresets.find((candidate) => candidate.key === presetKey) ?? demoMediplanPresets[0];
    const source = preset.plan;
    const demoId = `demo-${preset.key}-${Date.now()}`;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 45);
    const startKey = localDateKey(startDate);
    const demo: Mediplan = {
      ...source,
      id: demoId,
      name: `${source.name} (Demo)`,
      importedAt: startKey,
      isActive: true,
      activationType: "manual",
      activeFrom: startKey,
      activeUntil: null,
      activationPeriods: [{ from: startKey, until: null }],
      planKind: "replacement",
      medications: source.medications.map((med) => ({ ...med })),
    };
    const targetPatient = patientProfileId(demo);
    setMediplans((prev) => [
      demo,
      ...prev.map((mp) => (
        mp.isActive && mp.planKind === "replacement" && patientProfileId(mp) === targetPatient
          ? deactivatePlan(mp, demo.activeFrom!)
          : mp
      )),
    ]);
    setDoseHistory((previousHistory) => {
      const nextHistory = { ...previousHistory };
      for (let daysAgo = 45; daysAgo >= 1; daysAgo -= 1) {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - daysAgo);
        const key = localDateKey(date);
        const doses = getScheduledDosesForDate(key, [demo]);
        const states: Record<string, DoseTakenState> = {};
        const isMissedDay = daysAgo % 13 === 0;
        const isDelayedDay = !isMissedDay && daysAgo % 6 === 0;

        doses.forEach((dose, index) => {
          if (isMissedDay && index >= doses.length - 2) return;
          states[dose.id] = isDelayedDay && index === 0 ? "delayed" : "taken";
        });
        nextHistory[key] = { ...(nextHistory[key] || {}), ...states };
      }

      // On today itself, mark all scheduled doses up to the current time as already taken
      const now = new Date();
      const todayKey = localDateKey(now);
      const fallbackTimes: Record<string, string> = { Morning: "07:30", Noon: "12:00", Evening: "18:30", Night: "22:00" };
      const todayDoses = getScheduledDosesForDate(todayKey, [demo]);
      const todayStates: Record<string, DoseTakenState> = {};
      for (const dose of todayDoses) {
        const timeStr = notifPrefs.times?.[dose.period] || fallbackTimes[dose.period] || "08:00";
        const [hh, mm] = timeStr.split(":").map(Number);
        const scheduledAt = new Date(now);
        scheduledAt.setHours(hh || 0, mm || 0, 0, 0);
        if (scheduledAt.getTime() <= now.getTime()) {
          todayStates[dose.id] = "taken";
        }
      }
      if (Object.keys(todayStates).length > 0) {
        nextHistory[todayKey] = { ...(nextHistory[todayKey] || {}), ...todayStates };
      }

      return nextHistory;
    });
    setDialog(null);
  };

  const removeDemoData = () => {
    const isDemoPlan = (plan: Mediplan) =>
      plan.id.startsWith("demo-") ||
      /\(Demo\)$/i.test(plan.name.trim()) ||
      Boolean(
        plan.id !== "mp1" &&
        plan.id !== "mp2" &&
        plan.chmed?.patient.ids.some((identifier) => identifier.sId === "urn:digimed:demo-patient"),
      );

    const demoPlans = mediplans.filter(isDemoPlan);
    const demoIds = new Set(demoPlans.map((plan) => plan.id));
    const hasDemoDoseHistory = Object.values(doseHistory).some((states) =>
      Object.keys(states).some((doseId) => doseId.startsWith("demo-") || Array.from(demoIds).some((id) => doseId.startsWith(`${id}:`))),
    );
    const hasDemoScheduleHistory = Object.values(scheduleHistory).some((doses) =>
      doses.some((dose) => dose.mediplanId.startsWith("demo-") || demoIds.has(dose.mediplanId)),
    );

    if (demoIds.size === 0 && !hasDemoDoseHistory && !hasDemoScheduleHistory) {
      window.alert(t.noDemoDataToRemove);
      return;
    }
    if (!window.confirm(t.confirmRemoveDemoData)) return;

    const retainedPlans = mediplans.filter((plan) => !demoIds.has(plan.id));
    const retainedMedNames = new Set([
      ...meds.map((med) => med.name.trim().toLowerCase()),
      ...retainedPlans.flatMap((plan) => plan.medications.map((med) => med.name.trim().toLowerCase())),
    ]);
    const removedDemoMedNames = new Set(
      demoPlans
        .flatMap((plan) => plan.medications.map((med) => med.name.trim().toLowerCase()))
        .filter((name) => !retainedMedNames.has(name)),
    );

    setDoseHistory((history) => Object.fromEntries(Object.entries(history).flatMap(([date, states]) => {
      const retained = Object.fromEntries(
        Object.entries(states).filter(
          ([doseId]) => !doseId.startsWith("demo-") && !Array.from(demoIds).some((id) => doseId.startsWith(`${id}:`)),
        ),
      );
      return Object.keys(retained).length ? [[date, retained]] : [];
    })));
    setScheduleHistory((history) => Object.fromEntries(Object.entries(history).flatMap(([date, doses]) => {
      const retained = doses.filter((dose) => !dose.mediplanId.startsWith("demo-") && !demoIds.has(dose.mediplanId));
      return retained.length === doses.length ? [[date, doses]] : retained.length ? [[date, retained]] : [];
    })));
    if (removedDemoMedNames.size > 0) {
      setCabinetMedicines((current) =>
        current.filter((medicine) => !removedDemoMedNames.has(medicine.name.trim().toLowerCase())),
      );
    }
    setMediplans((plans) => {
      const retained = plans.filter((plan) => !demoIds.has(plan.id));
      if (retained.some((plan) => plan.isActive)) return retained;
      const replacement = [...retained]
        .filter((plan) => plan.planKind === "replacement")
        .sort((a, b) => b.importedAt.localeCompare(a.importedAt))[0];
      const today = localDateKey(new Date());
      return replacement
        ? retained.map((plan) => plan.id === replacement.id ? activatePlan(plan, today) : plan)
        : retained;
    });
  };

  const openNewHolidayPlan = () => {
    const start = new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const startDate = localDateKey(start);
    const endDate = localDateKey(end);
    setEditingHolidayPlan({
      id: `holiday-${Date.now()}`,
      name: t.packlistDefault,
      startDate,
      endDate,
      bufferDays: 2,
      dateMode: "dates",
      durationDays: 7,
      items: calculateHolidayItems(mediplans, startDate, endDate, 2),
    });
    setHolidayDateMode("dates");
    setDialog("plan");
  };

  const openHolidayPlan = (plan: HolidayPlan) => {
    setSelectedHolidayPlanId(plan.id);
    setDialog("holiday-view");
  };

  const editHolidayPlan = (plan: HolidayPlan) => {
    setEditingHolidayPlan({ ...plan, items: plan.items.map((item) => ({ ...item })) });
    setHolidayDateMode(plan.dateMode || "dates");
    setDialog("plan");
  };

  const updateHolidayPlan = (updates: Partial<HolidayPlan>) => {
    setEditingHolidayPlan((current) => {
      if (!current) return null;
      const next = { ...current, ...updates };
      if ("startDate" in updates || "endDate" in updates || "bufferDays" in updates) {
        const recalculated = calculateHolidayItems(mediplans, next.startDate, next.endDate, next.bufferDays);
        next.items = recalculated.map((item) => ({ ...item, packed: false }));
      }
      return next;
    });
  };

  const saveHolidayPlan = () => {
    if (!editingHolidayPlan || !editingHolidayPlan.name.trim() || editingHolidayPlan.endDate < editingHolidayPlan.startDate) return;
    const savedPlan = { ...editingHolidayPlan, dateMode: holidayDateMode, durationDays: holidayDateMode === "duration" ? Math.max(1, Math.round((new Date(editingHolidayPlan.endDate).getTime() - new Date(editingHolidayPlan.startDate).getTime()) / 86_400_000) + 1) : undefined };
    setHolidayPlans((plans) => {
      const exists = plans.some((plan) => plan.id === savedPlan.id);
      return exists
        ? plans.map((plan) => plan.id === savedPlan.id ? savedPlan : plan)
        : [savedPlan, ...plans];
    });
    setSelectedHolidayPlanId(savedPlan.id);
    setEditingHolidayPlan(null);
    setDialog("holiday-view");
  };

  const deleteHolidayPlan = (id: string) => {
    const plan = holidayPlans.find((candidate) => candidate.id === id);
    if (!plan || !window.confirm(t.confirmDeleteHolidayPlan(plan.name))) return;
    setHolidayPlans((plans) => plans.filter((plan) => plan.id !== id));
    if (selectedHolidayPlanId === id) setSelectedHolidayPlanId(null);
    setDialog(null);
  };

  const toggleHolidayItemPacked = (planId: string, itemKey: string) => {
    setHolidayPlans((plans) => plans.map((plan) => plan.id !== planId ? plan : {
      ...plan,
      items: plan.items.map((item) => item.key === itemKey ? { ...item, packed: !item.packed } : item),
    }));
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      await storageService.readyInit();
      const { initNotifications, requestNotificationPermissions } = await import("./notifications");
      await initNotifications();
      if (mounted) {
        const data = await storageService.getAll();
        const storedPrefs = await storageService.getNotifPrefs();
        if (storedPrefs) setNotifPrefs((p) => ({ ...p, ...storedPrefs }));
        setMediplans(data);
        setCabinetMedicines((current) => storageService.syncCabinet(storageService.getCabinet(current), data));
        setDoseHistory(storageService.getDoseHistory());
        setScheduleHistory(storageService.getScheduleHistory());
        setAdHocHistory(storageService.getAdHocHistory());
        setHolidayPlans(storageService.getHolidayPlans());
        setLang(storageService.getLanguage());
        setStorageReady(true);
      }
      if (mounted && notifPrefs.enabled) {
        await requestNotificationPermissions();
      }
    })();
    return () => { mounted = false; };
  }, []);

  // schedule notifications when prefs or mediplans change
  useEffect(() => {
    let mounted = true;
    (async () => {
      const notif = await import("./notifications");
      notif.setNotificationLanguage(lang);
      await storageService.saveNotifPrefs(notifPrefs);
      if (!notifPrefs.enabled) {
        await notif.clearAllScheduledNotifications();
        return;
      }

      await notif.initNotifications();
      await notif.requestNotificationPermissions();

      // reschedule: clear then add
      await notif.clearAllScheduledNotifications();
      const activeMps = mediplans.filter((mp) => mp.isActive);
      const periods = Object.keys(notifPrefs.times || {});
      for (const period of periods) {
        const baseTime = notifPrefs.times[period];
        if (!baseTime) continue;
        // compute scheduled time today or tomorrow
        const [hh, mm] = baseTime.split(":").map((s) => Number(s));
        for (const mp of activeMps) {
          // collect meds for this period
          const medsForPeriod = mp.medications.filter((m) => !isOptionalMed(m) && ((period === "Morning" && m.morning) || (period === "Noon" && m.noon) || (period === "Evening" && m.evening) || (period === "Night" && m.night)));
          if (medsForPeriod.length === 0) continue;
          // determine offset minutes
          let offset = 0;
          if (notifPrefs.timing === "before") offset = -Math.max(1, notifPrefs.minBefore);
          else if (notifPrefs.timing === "after") offset = Math.max(1, notifPrefs.minAfter);

          const dt = new Date();
          dt.setHours(hh, mm, 0, 0);
          if (dt.getTime() < Date.now()) dt.setDate(dt.getDate() + 1);
          dt.setMinutes(dt.getMinutes() + offset);
          if (!isPlanActiveOn(mp, localDateKey(dt)) && mp.activeFrom && localDateKey(dt) < mp.activeFrom) {
            const [year, month, day] = mp.activeFrom.split("-").map(Number);
            dt.setFullYear(year, month - 1, day);
          }
          if (!isPlanActiveOn(mp, localDateKey(dt))) continue;

          const detailed = notifPrefs.format === "detailed";
          const title = detailed ? t.notificationPlanTitle(mp.name) : t.notificationTitle;
          const body = detailed ? medsForPeriod.map((m) => `${m.name} - ${m.dose}`).join("\n") : t.notificationBody;
          const id = `${mp.id}-${period}`;
          await notif.scheduleNotification({ id, mediplanId: mp.id, title, body, scheduledAt: dt.toISOString(), repeat: "daily" });
        }
      }
    })();
    return () => { mounted = false; };
  }, [notifPrefs, mediplans, lang]);

  useEffect(() => {
    if (!storageReady) return;
    storageService.saveAll(mediplans);
    setCabinetMedicines((current) => storageService.syncCabinet(current, mediplans));
  }, [mediplans, storageReady]);

  useEffect(() => {
    storageService.saveDoseHistory(doseHistory);
  }, [doseHistory]);

  useEffect(() => {
    storageService.saveScheduleHistory(scheduleHistory);
  }, [scheduleHistory]);

  useEffect(() => {
    storageService.saveAdHocHistory(adHocHistory);
  }, [adHocHistory]);

  useEffect(() => {
    storageService.saveHolidayPlans(holidayPlans);
  }, [holidayPlans]);

  useEffect(() => {
    storageService.saveCabinet(cabinetMedicines);
  }, [cabinetMedicines]);

  const updateEMed = (idx: number, updates: Partial<MediplanMed>) =>
    setEditingMediplan((mp) => mp ? { ...mp, medications: mp.medications.map((m, i) => i === idx ? {
      ...m,
      ...updates,
      chmed: updates.name !== undefined ? { ...(m.chmed || { idType: 1, autoMed: false, unit: "Stk", amount: 1 }), id: updates.name } : m.chmed,
    } : m) } : null);
  const addEMed = () =>
    setEditingMediplan((mp) => {
      if (!mp) return null;
      const own = isOwnMediplan(mp);
      return {
        ...mp,
        medications: [
          ...mp.medications,
          {
            name: "",
            dose: "",
            morning: false,
            noon: false,
            evening: false,
            night: false,
            instructions: "",
            reason: "",
            prescriber: own ? t.privatePersonLabel : "",
            trackingMode: own ? "optional" : "mandatory",
            includeInCabinet: own ? false : true,
            chmed: { id: "", idType: 1, autoMed: own, inReserve: own, unit: "Stk", amount: 1 },
          },
        ],
      };
    });
  const removeEMed = (idx: number) => {
    const medication = editingMediplan?.medications[idx];
    if (!medication) return;
    if (medication.name.trim() && !window.confirm(t.confirmDeleteMedication(medication.name))) return;
    setEditingMediplan((mp) => mp ? { ...mp, medications: mp.medications.filter((_, i) => i !== idx) } : null);
  };
  const saveMediplan = () => {
    if (!editingMediplan) return;
    const cleanedMeds = editingMediplan.medications.filter((m) => m.name.trim().length > 0);
    const planToSave: Mediplan = {
      ...editingMediplan,
      name: editingMediplan.name.trim() || t.ownMpDefaultName,
      medications: cleanedMeds,
    };
    setScheduleHistory((history) => archivePastSchedules(mediplans, history));
    setMediplans((prev) =>
      prev.some((mp) => mp.id === planToSave.id)
        ? prev.map((mp) => (mp.id === planToSave.id ? planToSave : mp))
        : [planToSave, ...prev],
    );
    close();
  };
  const createOwnMediplan = () => {
    const todayKey = localDateKey(new Date());
    const ownId = `own-${Date.now()}`;
    const existingPatient = mediplans.find((mp) => mp.isActive && mp.chmed?.patient)?.chmed?.patient
      || mediplans.find((mp) => mp.chmed?.patient)?.chmed?.patient;
    const newOwnPlan: Mediplan = {
      id: ownId,
      name: t.ownMpDefaultName,
      importedAt: todayKey,
      isActive: true,
      activationType: "manual",
      activeFrom: todayKey,
      activeUntil: null,
      activationPeriods: [{ from: todayKey, until: null }],
      planKind: "supplemental",
      chmed: {
        author: 2,
        documentCreatedAt: new Date().toISOString(),
        patient: existingPatient
          ? { ...existingPatient, ids: existingPatient.ids.map((id) => ({ ...id })) }
          : {
              fName: "",
              lName: "",
              bdt: "",
              gender: 2,
              lng: lang,
              ids: [{ type: 2, val: `private-${ownId}`, sId: "urn:digimed:private-patient" }],
            },
      },
      medications: [
        {
          name: "",
          dose: "",
          morning: false,
          noon: false,
          evening: false,
          night: false,
          instructions: "",
          reason: "",
          prescriber: t.privatePersonLabel,
          trackingMode: "optional",
          includeInCabinet: false,
          chmed: { id: "", idType: 1, autoMed: true, inReserve: true, unit: "Stk", amount: 1 },
        },
      ],
    };
    setEditingMediplan(newOwnPlan);
    setDialog("mp-edit");
  };
  const openEdit = (mp: Mediplan) => {
    setEditingMediplan({ ...mp, medications: mp.medications.map((m) => ({ ...m })) });
    setDialog("mp-edit");
  };
  const handlePrint = async (mp: Mediplan) => {
    try {
      await shareMediplanPdf(mp, lang);
    } catch (error) {
      console.error("Failed to generate or share Mediplan PDF:", error);
      window.alert(t.pdfShareFailed);
    }
  };

  const deleteMediplan = (plan: Mediplan) => {
    if (!window.confirm(t.confirmDeleteMediplan(plan.name))) return;
    setScheduleHistory((history) => archivePastSchedules(mediplans, history));
    setMediplans((current) => current.filter((candidate) => candidate.id !== plan.id));
    setMenuState(null);
  };

  const openCardMenu = (e: MouseEvent<HTMLElement>, id: string) => {
    e.stopPropagation();
    const anchor = e.currentTarget;
    const scrollTarget = anchor.closest<HTMLElement>("[data-menu-anchor]") || anchor;
    setMenuState(null);
    scrollTarget.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });

    window.setTimeout(() => {
      const rect = anchor.getBoundingClientRect();
      const frame = phoneFrameRef.current?.getBoundingClientRect();
      if (!frame) return;

      const menuHeight = 188;
      const bottomNavClearance = 72;
      const gap = 4;
      const availableBelow = frame.bottom - bottomNavClearance - rect.bottom;
      const preferredTop = availableBelow >= menuHeight
        ? rect.bottom - frame.top + gap
        : rect.top - frame.top - menuHeight - gap;
      const maxTop = frame.height - bottomNavClearance - menuHeight - 8;
      setMenuState({ id, top: Math.max(8, Math.min(preferredTop, maxTop)) });
    }, 280);
  };

  return (
    <div className="h-dvh bg-transparent p-0 text-foreground">
      <div className="mx-auto flex h-dvh w-full max-w-[560px] flex-col">
        <div ref={phoneFrameRef} className="relative flex h-dvh w-full flex-1 flex-col overflow-hidden bg-transparent">
          <main className="relative flex flex-1 flex-col overflow-hidden px-5 pt-6 pb-24">
            {tab === "home" && (
              <HomeTab
                compact={compact}
                onToggleCompact={() => setCompact((value) => !value)}
                onOpenDialog={(dialogName) => setDialog(dialogName)}
                onSelectMedicine={(medicine) => setSelected(medicine)}
                onSelectDate={setSelectedDate}
                lang={lang}
                mediplans={mediplans}
                periodTimes={notifPrefs.times}
                takenDoseStates={doseHistory[localDateKey(new Date())] || {}}
                doseHistory={doseHistory}
                scheduleHistory={scheduleHistory}
                adHocHistory={adHocHistory}
                onToggleDoseTaken={toggleDoseTaken}
                onLogAdHocIntake={logAdHocIntake}
                onRemoveAdHocIntake={removeAdHocIntake}
                holidayPlans={holidayPlans}
                onNewHolidayPlan={openNewHolidayPlan}
                onOpenHolidayPlan={openHolidayPlan}
              />
            )}

            {tab === "cabinet" && (
              <CabinetTab
                cabinet={cabinet}
                sort={sort}
                onSortChange={setSort}
                orderMode={orderMode}
                selectedOrderMedicines={selectedOrderMedicines}
                onToggleOrderMedicine={(name) => setSelectedOrderMedicines((selected) => selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name])}
                onOpenDialog={(dialogName) => setDialog(dialogName)}
                onSelectMedicine={(medicine) => setSelected(medicine)}
                lang={lang}
              />
            )}

            {tab === "settings" && (
              <SettingsTab
                lang={lang}
                mediplans={mediplans}
                notifPrefs={notifPrefs}
                periods={periods}
                onOpenDialog={(dialogName) => setDialog(dialogName)}
                onToggleLanguage={(nextLang) => setLang(nextLang)}
                onToggleMpActive={toggleMpActive}
                onOpenCardMenu={openCardMenu}
                onSetNotif={setNotif}
                onSetPeriodTime={setPeriodTime}
                onSetMenuState={setMenuState}
                onSelectMediplan={setSelectedMediplan}
                onOpenEdit={openEdit}
                onHandlePrint={handlePrint}
                onCreateOwnMediplan={createOwnMediplan}
                onAddDemoMediplan={() => setDialog("demo-picker")}
                onRemoveDemoData={removeDemoData}
                onTestNotification={async () => {
                  try {
                    const notif = await import("./notifications");
                    await notif.initNotifications();
                    await notif.requestNotificationPermissions();
                    const id = `debug-${Date.now()}`;
                    const when = new Date(Date.now() + 5_000).toISOString();
                    notif.setNotificationLanguage(lang);
                    await notif.scheduleNotification({ id, mediplanId: null as any, title: t.testNotificationTitle, body: t.testNotificationBody, scheduledAt: when, repeat: null });
                  } catch (e) {
                    console.warn("Failed to schedule test notification", e);
                  }
                }}
              />
            )}
          </main>

          {tab === "cabinet" && (
            <div className="absolute bottom-24 left-5 right-5 z-20 flex justify-end gap-2">
              <button onClick={() => { setOrderMode((value) => !value); if (orderMode) setSelectedOrderMedicines([]); }} className={`relative grid size-14 place-items-center rounded-2xl shadow-xl ${orderMode ? "bg-secondary text-foreground" : "bg-primary text-primary-foreground"}`}>
                <ShoppingCart size={21} />
                {selectedOrderMedicines.length > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground">{selectedOrderMedicines.length}</span>}
              </button>
              {orderMode && <button disabled={selectedOrderMedicines.length === 0} onClick={() => setDialog("order")} className="rounded-2xl bg-accent px-5 py-3 text-accent-foreground shadow-xl disabled:opacity-40">{t.orderNow}</button>}
            </div>
          )}

          <BottomNav tab={tab} onTabChange={setTab} />

          {menuState && (() => {
            const mp = mediplans.find((m) => m.id === menuState.id);
            if (!mp) return null;
            return (
              <>
                <div className="absolute inset-0 z-30" onClick={() => setMenuState(null)} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className="absolute right-5 z-40 w-48 overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
                  style={{ top: menuState.top }}
                >
                  {[
                    { label: t.viewBtn, icon: <Eye size={15} />, action: () => { setSelectedMediplan(mp); setDialog("mp-view"); } },
                    { label: t.editBtn, icon: <Pencil size={15} />, action: () => openEdit(mp) },
                    { label: t.shareBtn, icon: <Share2 size={15} />, action: () => handlePrint(mp) },
                  ].map((item, i) => (
                    <button key={i} onClick={() => { item.action(); setMenuState(null); }} className={`flex w-full items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-secondary ${i > 0 ? "border-t border-border/40" : ""}`}>
                      <span className="text-muted-foreground">{item.icon}</span> {item.label}
                    </button>
                  ))}
                  <button onClick={() => deleteMediplan(mp)} className="flex w-full items-center gap-3 border-t border-border/40 px-4 py-3 text-sm text-red-600 transition-colors hover:bg-red-50">
                    <Trash2 size={15} /> {t.deleteBtn}
                  </button>
                </motion.div>
              </>
            );
          })()}

          <AppDialogs
            dialog={dialog}
            lang={lang}
            selected={selected}
            selectedDate={selectedDate}
            mediplans={mediplans}
            doseHistory={doseHistory}
            scheduleHistory={scheduleHistory}
            adHocHistory={adHocHistory}
            onRemoveAdHocIntake={removeAdHocIntake}
            holidayPlans={holidayPlans}
            editingHolidayPlan={editingHolidayPlan}
            selectedHolidayPlan={holidayPlans.find((plan) => plan.id === selectedHolidayPlanId) || null}
            holidayDateMode={holidayDateMode}
            selectedMediplan={selectedMediplan}
            editingMediplan={editingMediplan}
            onClose={close}
            onSetDialog={setDialog}
            onSetTab={setTab}
            onSetMediplans={setMediplans}
            onSetEditingMediplan={setEditingMediplan}
            onOpenEdit={openEdit}
            onHandlePrint={handlePrint}
            onUpdateEditingMed={updateEMed}
            onAddEditingMed={addEMed}
            onRemoveEditingMed={removeEMed}
            onSaveMediplan={saveMediplan}
            onAdjustStock={adjustCabinetStock}
            onNewHolidayPlan={openNewHolidayPlan}
            onOpenHolidayPlan={openHolidayPlan}
            onEditHolidayPlan={editHolidayPlan}
            onUpdateHolidayPlan={updateHolidayPlan}
            onSaveHolidayPlan={saveHolidayPlan}
            onDeleteHolidayPlan={deleteHolidayPlan}
            onToggleHolidayItemPacked={toggleHolidayItemPacked}
            onSetHolidayDateMode={setHolidayDateMode}
            selectedOrderMedicineNames={selectedOrderMedicines}
            onOrderFinished={() => { setSelectedOrderMedicines([]); setOrderMode(false); }}
            onImportScannedMediplan={importScannedMediplan}
            onAddDemoMediplan={addDemoMediplan}
            periodTimes={notifPrefs.times}
          />
        </div>
      </div>
    </div>
  );
}
