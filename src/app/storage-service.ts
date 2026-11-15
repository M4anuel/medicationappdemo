import type { AdHocHistory, DoseTakenState, HolidayPlan, Lang, Medicine, Mediplan, NotifPrefs } from "./types";
import type { ScheduleHistory } from "./calendar-status";
import {
  clearStorage as _clear,
  initStorage as _initStorage,
  loadAdHocHistory as _loadAdHocHistory,
  loadCabinet as _loadCabinet,
  loadDoseHistory as _loadDoseHistory,
  loadHolidayPlans as _loadHolidayPlans,
  loadLanguage as _loadLanguage,
  loadMediplans as _load,
  loadNotifPrefs as _loadNotifPrefs,
  loadScheduleHistory as _loadScheduleHistory,
  saveAdHocHistory as _saveAdHocHistory,
  saveCabinet as _saveCabinet,
  saveDoseHistory as _saveDoseHistory,
  saveHolidayPlans as _saveHolidayPlans,
  saveLanguage as _saveLanguage,
  saveMediplans as _save,
  saveNotifPrefs as _saveNotifPrefs,
  saveScheduleHistory as _saveScheduleHistory,
  syncCabinetWithMediplans as _syncCabinetWithMediplans,
} from "./storage";

/**
 * High-level typed wrapper around the lower-level storage functions.
 * Keeps a small in-memory cache for mediplans and exposes unified persistence helpers.
 */
export class StorageService {
  private cache: Mediplan[] | null = null;
  private ready = false;

  async readyInit() {
    if (this.ready) return;
    await _initStorage();
    this.cache = await _load();
    this.ready = true;
  }

  async getAll(): Promise<Mediplan[]> {
    await this.readyInit();
    return this.cache ? [...this.cache] : [];
  }

  async saveAll(mediplans: Mediplan[]): Promise<void> {
    await this.readyInit();
    this.cache = [...mediplans];
    await _save(this.cache);
  }

  async add(m: Mediplan): Promise<void> {
    await this.readyInit();
    this.cache = [m, ...(this.cache || [])];
    await _save(this.cache);
  }

  async clear(): Promise<void> {
    this.cache = [];
    await _clear();
  }

  async getNotifPrefs(): Promise<Partial<NotifPrefs> | null> {
    await this.readyInit();
    return _loadNotifPrefs();
  }

  async saveNotifPrefs(prefs: NotifPrefs): Promise<void> {
    await _saveNotifPrefs(prefs);
  }

  getCabinet(fallback: Medicine[]): Medicine[] {
    return _loadCabinet(fallback);
  }

  saveCabinet(medicines: Medicine[]): void {
    _saveCabinet(medicines);
  }

  syncCabinet(cabinet: Medicine[], mediplans: Mediplan[]): Medicine[] {
    return _syncCabinetWithMediplans(cabinet, mediplans);
  }

  getHolidayPlans(): HolidayPlan[] {
    return _loadHolidayPlans();
  }

  saveHolidayPlans(plans: HolidayPlan[]): void {
    _saveHolidayPlans(plans);
  }

  getDoseHistory(): Record<string, Record<string, DoseTakenState>> {
    return _loadDoseHistory();
  }

  saveDoseHistory(history: Record<string, Record<string, DoseTakenState>>): void {
    _saveDoseHistory(history);
  }

  getScheduleHistory(): ScheduleHistory {
    return _loadScheduleHistory();
  }

  saveScheduleHistory(history: ScheduleHistory): void {
    _saveScheduleHistory(history);
  }

  getAdHocHistory(): AdHocHistory {
    return _loadAdHocHistory();
  }

  saveAdHocHistory(history: AdHocHistory): void {
    _saveAdHocHistory(history);
  }

  getLanguage(): Lang {
    return _loadLanguage();
  }

  saveLanguage(lang: Lang): void {
    _saveLanguage(lang);
  }
}

export const storageService = new StorageService();

export default StorageService;
