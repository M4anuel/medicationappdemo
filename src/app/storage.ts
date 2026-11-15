import type { AdHocHistory, DoseTakenState, HolidayPlan, Lang, Medicine, Mediplan } from "./types";
import type { ScheduleHistory } from "./calendar-status";
import { migrations } from "./migrations";
import { demoMediplanPresets, initialMediplans, periodKeys, periods } from "./data";
import { isOptionalMed } from "./utils";

const STORAGE_KEY = "digimed-demo:mediplans";
const MIGRATIONS_KEY = "digimed-demo:migrations";
const NOTIF_PREFS_KEY = "digimed-demo:notifprefs";
const HOLIDAY_PLANS_KEY = "digimed-demo:holiday-plans";
const CABINET_KEY = "digimed-demo:cabinet";
export const DOSE_HISTORY_KEY = "digimed-demo:dose-history";
export const SCHEDULE_HISTORY_KEY = "digimed-demo:schedule-history";
export const ADHOC_HISTORY_KEY = "digimed-demo:adhoc-history";
export const LANGUAGE_KEY = "digimed-demo:language";

const KV_SYNC_KEYS = [
  HOLIDAY_PLANS_KEY,
  CABINET_KEY,
  DOSE_HISTORY_KEY,
  SCHEDULE_HISTORY_KEY,
  ADHOC_HISTORY_KEY,
  LANGUAGE_KEY,
  "digimed-demo:patient-profiles",
  "digimed-demo:practice-favorites",
  "digimed-demo:orders",
];

let sqliteAvailable = false;
let sqliteConn: any = null;

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function restoreDemoChmedData(plan: Mediplan): Mediplan {
  if (plan.chmed && plan.medications.every((medication) => medication.chmed)) return plan;
  const presetMatch = demoMediplanPresets.find((preset) => plan.id.startsWith(`demo-${preset.key}-`) || plan.id === preset.plan.id);
  const template = presetMatch
    ? presetMatch.plan
    : plan.id === "mp2"
      ? initialMediplans[1]
      : plan.id === "mp1" || plan.id.startsWith("demo-")
        ? initialMediplans[0]
        : null;
  if (!template) return plan;
  return {
    ...plan,
    chmed: plan.chmed || template.chmed,
    medications: plan.medications.map((medication) => ({
      ...medication,
      chmed: medication.chmed || template.medications.find((candidate) => candidate.name === medication.name)?.chmed,
    })),
  };
}


async function syncKvStoreWithLocalStorage(): Promise<void> {
  if (!sqliteAvailable || !sqliteConn) return;
  try {
    await sqliteConn.execute(`CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT)`);
    const res = await sqliteConn.query(`SELECT k, v FROM app_kv`);
    const rows = (res && (res.values || res.rows)) || [];
    const sqliteMap = new Map<string, string>();
    for (const row of rows) {
      const k = row.k ?? row[0];
      const v = row.v ?? row[1];
      if (typeof k === "string" && typeof v === "string") {
        sqliteMap.set(k, v);
        try {
          localStorage.setItem(k, v);
        } catch (_e) {
          // ignore localStorage write errors
        }
      }
    }

    for (const key of KV_SYNC_KEYS) {
      if (!sqliteMap.has(key)) {
        try {
          const localVal = localStorage.getItem(key);
          if (localVal !== null) {
            await sqliteConn.run(`INSERT OR REPLACE INTO app_kv (k, v) VALUES (?, ?)`, [key, localVal]);
          }
        } catch (_e) {
          // ignore migration sync errors
        }
      }
    }
  } catch (e) {
    console.warn("Failed to synchronize SQLite app_kv store:", e);
  }
}

export function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (_e) {
    return fallback;
  }
}

export function writeStoredJson(key: string, value: unknown): void {
  const serialized = JSON.stringify(value);
  try {
    localStorage.setItem(key, serialized);
  } catch (e) {
    console.error(`Failed to save ${key} to localStorage:`, e);
  }
  if (sqliteAvailable && sqliteConn) {
    Promise.resolve(
      sqliteConn.run(`INSERT OR REPLACE INTO app_kv (k, v) VALUES (?, ?)`, [key, serialized]),
    ).catch((e: unknown) => {
      console.error(`Failed to save ${key} to SQLite app_kv:`, e);
    });
  }
}

// migrations are defined in ./migrations and imported above

async function ensureMigrationsTable(): Promise<void> {
  if (sqliteAvailable && sqliteConn) {
    await sqliteConn.execute(`CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY, name TEXT, applied_at TEXT)`);
  } else {
    if (!localStorage.getItem(MIGRATIONS_KEY)) localStorage.setItem(MIGRATIONS_KEY, JSON.stringify([]));
  }
}

async function getAppliedMigrations(): Promise<string[]> {
  if (sqliteAvailable && sqliteConn) {
    try {
      const res = await sqliteConn.query(`SELECT id FROM migrations`);
      const vals = (res && (res.values || res.rows)) || [];
      return vals.map((r: any) => r.id || r[0]);
    } catch (e) {
      return [];
    }
  }
  try {
    const raw = localStorage.getItem(MIGRATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    // support either array of ids or array of objects
    if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "string") {
      return parsed as string[];
    }
    if (Array.isArray(parsed)) {
      return parsed.map((p: any) => p.id).filter(Boolean);
    }
    return [];
  } catch (e) {
    return [];
  }
}

async function recordAppliedMigration(id: string, name: string): Promise<void> {
  const ts = new Date().toISOString();
  if (sqliteAvailable && sqliteConn) {
    await sqliteConn.run(`INSERT OR REPLACE INTO migrations (id,name,applied_at) VALUES (?,?,?)`, [id, name, ts]);
    return;
  }
  const raw = localStorage.getItem(MIGRATIONS_KEY);
  const arr = raw ? (JSON.parse(raw) as Array<any>) : [];
  arr.push({ id, name, applied_at: ts });
  localStorage.setItem(MIGRATIONS_KEY, JSON.stringify(arr));
}

async function applyMigrations(): Promise<void> {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();
  for (const m of migrations) {
    if (applied.includes(m.id)) continue;
    if (sqliteAvailable && sqliteConn) {
      // run each migration inside a transaction when using sqlite
      try {
        await sqliteConn.run("BEGIN");
        await m.up({ sqliteConn, localStorage });
        await recordAppliedMigration(m.id, m.name);
        await sqliteConn.run("COMMIT");
      } catch (e) {
        try {
          await sqliteConn.run("ROLLBACK");
        } catch (rbErr) {
          console.error("Rollback failed:", rbErr);
        }
        console.error(`Migration ${m.id} failed:`, e);
        throw e;
      }
    } else {
      try {
        await m.up({ sqliteConn, localStorage });
        await recordAppliedMigration(m.id, m.name);
      } catch (e) {
        console.error(`Migration ${m.id} failed:`, e);
        throw e;
      }
    }
  }
}

/**
 * Initialize storage backend.
 * Attempts to use Capacitor SQLite on native platforms, falls back to localStorage.
 */
export async function initStorage(): Promise<{ backend: "local" | "sqlite" }> {
  // This public demo always uses browser storage.
  sqliteAvailable = false;
  // apply migrations before reading data
  await applyMigrations();
  await syncKvStoreWithLocalStorage();

  return { backend: sqliteAvailable ? "sqlite" : "local" };
}

// Expose sqlite helpers for other modules (notifications service)
export function isSqliteAvailable(): boolean {
  return sqliteAvailable;
}

export function getSqliteConn(): any {
  return sqliteConn;
}

export async function saveNotifPrefs(prefs: any): Promise<void> {
  try {
    if (sqliteAvailable && sqliteConn) {
      try {
        await sqliteConn.run(`CREATE TABLE IF NOT EXISTS notif_prefs (k TEXT PRIMARY KEY, v TEXT)`);
        await sqliteConn.run(`INSERT OR REPLACE INTO notif_prefs (k,v) VALUES (?,?)`, ["prefs", JSON.stringify(prefs)]);
        return;
      } catch (e) {
        // fall back to localStorage
      }
    }
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs));
  } catch (e) {
    console.error("Failed to save notif prefs:", e);
  }
}

export async function loadNotifPrefs(): Promise<any | null> {
  try {
    if (sqliteAvailable && sqliteConn) {
      try {
        const res = await sqliteConn.query(`SELECT v FROM notif_prefs WHERE k = ?`, ["prefs"]);
        const vals = (res && (res.values || res.rows)) || [];
        if (vals && vals[0] && (vals[0].v || vals[0][0])) {
          const raw = vals[0].v || vals[0][0];
          return JSON.parse(raw);
        }
      } catch (e) {
        // ignore and fall back
      }
    }
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export async function loadMediplans(): Promise<Mediplan[]> {
  if (sqliteAvailable && sqliteConn) {
    try {
      const res = await sqliteConn.query("SELECT * FROM mediplans");
      const values = (res && res.values) || (res && res.rows) || [];
      if (!values || values.length === 0) return [];
      const parsed = values.map((r: any) => ({
        id: r.id,
        name: r.name,
        importedAt: r.importedAt,
        isActive: !!r.isActive,
        activationType: r.activationType,
        activeFrom: r.activeFrom || r.importedAt,
        activeUntil: r.activeUntil || null,
        activationPeriods: r.activationPeriods
          ? JSON.parse(r.activationPeriods)
          : (r.isActive ? [{ from: r.activeFrom || r.importedAt, until: r.activeUntil || null }] : []),
        planKind: r.planKind || (r.activationType === "auto" ? "replacement" : "supplemental"),
        chmed: r.chmed ? JSON.parse(r.chmed) : undefined,
        medications: JSON.parse(r.medications),
      })) as Mediplan[];
      return parsed.map(restoreDemoChmedData);
    } catch (e) {
      console.error("Failed to load mediplans from sqlite, falling back:", e);
    }
  }

  // fallback to localStorage
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Mediplan[];
    return parsed.map((plan) => restoreDemoChmedData({
      ...plan,
      activeFrom: plan.activeFrom || plan.importedAt,
      activeUntil: plan.activeUntil || null,
      activationPeriods: plan.activationPeriods || (plan.isActive ? [{ from: plan.activeFrom || plan.importedAt, until: plan.activeUntil || null }] : []),
      planKind: plan.planKind || (plan.activationType === "auto" ? "replacement" : "supplemental"),
    }));
  } catch (e) {
    console.error("Failed to load mediplans from storage:", e);
    return [];
  }
}

export function loadHolidayPlans(): HolidayPlan[] {
  const plans = readStoredJson<Array<HolidayPlan & { items?: Array<HolidayPlan["items"][number] & { included?: boolean }> }>>(HOLIDAY_PLANS_KEY, []);
  return plans.map((plan) => ({
    ...plan,
    dateMode: plan.dateMode || "dates",
    items: (plan.items || []).map(({ included: _included, ...item }) => ({ ...item, packed: item.packed ?? false })),
  }));
}

export function saveHolidayPlans(plans: HolidayPlan[]): void {
  writeStoredJson(HOLIDAY_PLANS_KEY, plans);
}

export function loadCabinet(fallback: Medicine[]): Medicine[] {
  const stored = readStoredJson<Medicine[] | null>(CABINET_KEY, null);
  return stored ? stored : fallback.map((medicine) => ({ ...medicine }));
}

export function saveCabinet(medicines: Medicine[]): void {
  writeStoredJson(CABINET_KEY, medicines);
}

export function syncCabinetWithMediplans(cabinet: Medicine[], mediplans: Mediplan[]): Medicine[] {
  if (mediplans.length === 0) return cabinet;

  const nextCabinet = cabinet.map((item) => ({ ...item }));
  const byName = new Map(nextCabinet.map((item, idx) => [item.name.toLocaleLowerCase(), idx]));
  const includedKeys = new Set<string>();
  const excludedKeys = new Set<string>();

  // Prioritize active mediplans when syncing metadata, then inactive ones
  const orderedPlans = [
    ...mediplans.filter((mp) => mp.isActive),
    ...mediplans.filter((mp) => !mp.isActive),
  ];

  for (const plan of orderedPlans) {
    for (const med of plan.medications) {
      const trimmedName = med.name.trim();
      if (!trimmedName) continue;

      const key = trimmedName.toLocaleLowerCase();
      const times = periods.filter((_, i) => Boolean(med[periodKeys[i]]));
      const optional = isOptionalMed(med);
      const shouldInclude = optional
        ? Boolean(med.includeInCabinet)
        : med.includeInCabinet !== false && (times.length > 0 || Boolean(med.includeInCabinet));

      if (!shouldInclude) {
        if (optional || med.includeInCabinet === false) {
          excludedKeys.add(key);
        }
        continue;
      }

      includedKeys.add(key);
      const perDoseAmount = med.chmed?.unit === "Stk" && med.chmed.amount > 0 ? med.chmed.amount : 1;
      const daily = Math.max(0.1, perDoseAmount * Math.max(1, times.length));
      const existingIndex = byName.get(key);
      const prescriber = med.prescriber || (plan.chmed?.author === 2 ? "Privatperson" : "");

      if (existingIndex === undefined) {
        byName.set(key, nextCabinet.length);
        nextCabinet.push({
          name: trimmedName,
          times,
          prescriber,
          stock: 0,
          daily,
          status: "upcoming",
          dose: med.dose || undefined,
          instructions: med.instructions || undefined,
          reason: med.reason || undefined,
        });
      } else if (plan.isActive) {
        const existing = nextCabinet[existingIndex];
        nextCabinet[existingIndex] = {
          ...existing,
          times,
          daily,
          prescriber: prescriber || existing.prescriber,
          dose: med.dose || existing.dose,
          instructions: med.instructions || existing.instructions,
          reason: med.reason || existing.reason,
        };
      }
    }
  }

  return nextCabinet.filter((item) => {
    const key = item.name.trim().toLocaleLowerCase();
    return !(excludedKeys.has(key) && !includedKeys.has(key));
  });
}

export function loadAdHocHistory(): AdHocHistory {
  return readStoredJson<AdHocHistory>(ADHOC_HISTORY_KEY, {});
}

export function saveAdHocHistory(history: AdHocHistory): void {
  writeStoredJson(ADHOC_HISTORY_KEY, history);
}

export function loadDoseHistory(): Record<string, Record<string, DoseTakenState>> {
  try {
    const history = readStoredJson<Record<string, Record<string, DoseTakenState>>>(DOSE_HISTORY_KEY, {});
    const todayKey = localDateKey(new Date());
    const legacy = localStorage.getItem(`digimed-demo:taken:${todayKey}`);
    if (!legacy || history[todayKey]) return history;

    const parsed = JSON.parse(legacy);
    history[todayKey] = Array.isArray(parsed)
      ? Object.fromEntries(parsed.map((id) => [id, "taken" as const]))
      : parsed;
    return history;
  } catch (_e) {
    return {};
  }
}

export function saveDoseHistory(history: Record<string, Record<string, DoseTakenState>>): void {
  writeStoredJson(DOSE_HISTORY_KEY, history);
}

export function loadScheduleHistory(): ScheduleHistory {
  return readStoredJson<ScheduleHistory>(SCHEDULE_HISTORY_KEY, {});
}

export function saveScheduleHistory(history: ScheduleHistory): void {
  writeStoredJson(SCHEDULE_HISTORY_KEY, history);
}

export function loadLanguage(): Lang {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY);
    if (stored === "de" || stored === "en" || stored === "fr" || stored === "it" || stored === "es") {
      return stored;
    }
    const parsed = stored ? JSON.parse(stored) : null;
    if (parsed === "de" || parsed === "en" || parsed === "fr" || parsed === "it" || parsed === "es") {
      return parsed;
    }
  } catch (_e) {
    // ignore
  }
  return "de";
}

export function saveLanguage(lang: Lang): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang);
  } catch (_e) {
    // ignore
  }
  if (sqliteAvailable && sqliteConn) {
    Promise.resolve(
      sqliteConn.run(`INSERT OR REPLACE INTO app_kv (k, v) VALUES (?, ?)`, [LANGUAGE_KEY, lang]),
    ).catch(() => {});
  }
}

export async function saveMediplans(mediplans: Mediplan[]): Promise<void> {
  if (sqliteAvailable && sqliteConn) {
    try {
      await sqliteConn.run("BEGIN");
      await sqliteConn.execute("DELETE FROM mediplans");
      for (const mp of mediplans) {
        const medications = JSON.stringify(mp.medications || []);
        const stmt = `INSERT OR REPLACE INTO mediplans (id,name,importedAt,isActive,activationType,activeFrom,activeUntil,activationPeriods,planKind,chmed,medications) VALUES (?,?,?,?,?,?,?,?,?,?,?)`;
        await sqliteConn.run(stmt, [mp.id, mp.name, mp.importedAt, mp.isActive ? 1 : 0, mp.activationType, mp.activeFrom || mp.importedAt, mp.activeUntil || null, JSON.stringify(mp.activationPeriods || []), mp.planKind || (mp.activationType === "auto" ? "replacement" : "supplemental"), mp.chmed ? JSON.stringify(mp.chmed) : null, medications]);
      }
      await sqliteConn.run("COMMIT");
      return;
    } catch (e) {
      try {
        await sqliteConn.run("ROLLBACK");
      } catch (_rollbackError) {
        // The transaction may not have started.
      }
      console.error("Failed to save mediplans to sqlite, falling back:", e);
    }
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mediplans));
  } catch (e) {
    console.error("Failed to save mediplans to storage:", e);
  }
}

export async function clearStorage(): Promise<void> {
  if (sqliteAvailable && sqliteConn) {
    try {
      await sqliteConn.execute("DELETE FROM mediplans");
      return;
    } catch (e) {
      console.error("Failed to clear sqlite storage:", e);
    }
  }

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error("Failed to clear storage:", e);
  }
}

export default {
  initStorage,
  loadMediplans,
  saveMediplans,
  clearStorage,
};
