import { Bell, Bug, Camera, Eye, MoreVertical, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import type { MouseEvent as ReactMouseEvent } from "react";
import type { Dialog, Lang, Mediplan, NotifPrefs } from "../types";
import { T } from "../translations";
import { Toggle } from "./Toggle";
import { formatDate } from "../date-format";

interface SettingsTabProps {
  lang: Lang;
  mediplans: Mediplan[];
  notifPrefs: NotifPrefs;
  periods: string[];
  onOpenDialog: (dialog: Dialog) => void;
  onToggleLanguage: (next: Lang) => void;
  onToggleMpActive: (id: string) => void;
  onOpenCardMenu: (event: ReactMouseEvent<HTMLElement>, id: string) => void;
  onSetNotif: <K extends keyof NotifPrefs>(key: K, value: NotifPrefs[K]) => void;
  onSetPeriodTime: (period: string, time: string) => void;
  onSetMenuState: (value: { id: string; top: number } | null) => void;
  onSelectMediplan: (mp: Mediplan) => void;
  onOpenEdit: (mp: Mediplan) => void;
  onHandlePrint: (mp: Mediplan) => void;
  onCreateOwnMediplan: () => void;
  onAddDemoMediplan: () => void;
  onRemoveDemoData: () => void;
  onTestNotification?: () => void;
}

export function SettingsTab({
  lang,
  mediplans,
  notifPrefs,
  periods,
  onOpenDialog,
  onToggleLanguage,
  onToggleMpActive,
  onOpenCardMenu,
  onSetNotif,
  onSetPeriodTime,
  onSetMenuState,
  onSelectMediplan,
  onOpenEdit,
  onHandlePrint,
  onCreateOwnMediplan,
  onAddDemoMediplan,
  onRemoveDemoData,
  onTestNotification,
}: SettingsTabProps) {
  const t = T[lang];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <header className="mb-4">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{t.appName}</p>
        <h1 className="mt-1 text-4xl font-semibold tracking-tight" style={{ fontFamily: "Fraunces, serif" }}>{t.settingsTitle}</h1>
      </header>
      <div className="flex-1 overflow-y-auto overflow-x-hidden pb-28 space-y-3">
        <button onClick={() => onOpenDialog("scan")} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground font-semibold">
          <Camera size={18} /> {t.scanNewMp}
        </button>
        <button onClick={onCreateOwnMediplan} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/40 bg-card px-4 py-3.5 text-primary font-semibold transition-colors hover:bg-primary/5">
          <Plus size={18} /> {t.createOwnMp}
        </button>

        <section className="rounded-[1.6rem] border border-border bg-card/75 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.languageCardTitle}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t.languageCardSubtitle}</p>
            </div>
            <select value={lang} onChange={(event) => onToggleLanguage(event.target.value as Lang)} className="rounded-xl border border-border bg-card px-3 py-2 text-sm">
              <option value="de">Deutsch</option><option value="en">English</option><option value="fr">Français</option><option value="it">Italiano</option><option value="es">Español</option>
            </select>
          </div>
        </section>

        {(() => {
          const active = mediplans.filter((mp) => mp.isActive);
          return active.length === 0
            ? <div className="rounded-[1.4rem] border border-dashed border-border bg-card/50 px-4 py-3 text-center"><p className="text-sm text-muted-foreground">{t.noActiveMp}</p></div>
            : <div className="rounded-[1.4rem] border border-primary/30 bg-primary/5 px-4 py-3 space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-primary">{t.activeMpHeader}</p>
              {active.map((mp) => (
                <div key={mp.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold text-sm">{mp.name}</p><p className="text-xs text-muted-foreground">{t.importedOn} {formatDate(mp.importedAt)}</p></div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${mp.activationType === "auto" ? "bg-blue-100 text-blue-700" : "bg-primary/15 text-primary"}`}>{mp.activationType === "auto" ? t.autoLabel : t.manualLabel}</span>
                </div>
              ))}
            </div>;
        })()}

        <section className="rounded-[1.6rem] border border-border bg-card/75 p-4 shadow-sm">
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3">{t.allMediplans}</h2>
          {mediplans.length === 0
            ? <p className="text-sm text-muted-foreground py-1">{t.noMediplans}</p>
            : <div className="space-y-2">
              {mediplans.map((mp) => (
                <div key={mp.id} data-menu-anchor className={`flex items-center gap-3 rounded-2xl border px-3 py-3 transition-colors ${mp.isActive ? "border-primary/30 bg-primary/5" : "border-border bg-[#fffdf8]"}`}>
                  <Toggle on={mp.isActive} onToggle={() => onToggleMpActive(mp.id)} />
                  <div className="flex-1 min-w-0">
                    <p className="truncate font-semibold text-sm leading-tight">{mp.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{formatDate(mp.importedAt)} · {t.medCount(mp.medications.length)}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 empty:hidden">
                      {(mp.chmed?.author === 2 || mp.id.startsWith("own-")) && (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">{t.privatePersonLabel}</span>
                      )}
                      {mp.isActive && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${mp.activationType === "auto" ? "bg-blue-100 text-blue-700" : "bg-primary/15 text-primary"}`}>{mp.activationType === "auto" ? t.autoLabel : t.manualLabel}</span>}
                    </div>
                  </div>
                  <button onClick={(e) => onOpenCardMenu(e, mp.id)} className="grid size-8 shrink-0 place-items-center rounded-xl bg-secondary">
                    <MoreVertical size={15} />
                  </button>
                </div>
              ))}
            </div>
          }
        </section>

        <section className="rounded-[1.6rem] border border-border bg-card/75 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Bug size={14} className="text-primary" />
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.debugSection}</h2>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <button type="button" onClick={onAddDemoMediplan} className="rounded-2xl bg-secondary px-3 py-2.5 text-sm font-semibold text-foreground">{t.addDemoMediplan}</button>
            <button type="button" onClick={onRemoveDemoData} className="flex items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700"><Trash2 size={16} /> {t.removeDemoData}</button>
            <button type="button" onClick={() => onTestNotification && onTestNotification()} className="rounded-2xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground">{t.testNotification}</button>
          </div>
        </section>

        <section className="rounded-[1.6rem] border border-border bg-card/75 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Bell size={14} className="text-primary" />
              <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.notifSection}</h2>
            </div>
            <Toggle on={notifPrefs.enabled} onToggle={() => onSetNotif("enabled", !notifPrefs.enabled)} />
          </div>
          <div className="mt-4 space-y-5">
            {notifPrefs.enabled && (
              <>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-2">{t.periodTimesTitle}</p>
              <div className="space-y-1.5">
                {periods.map((p) => (
                  <div key={p} className="flex items-center justify-between rounded-2xl bg-secondary px-4 py-2.5">
                    <span className="text-sm">{t.periodLabels[p]}</span>
                    <input type="time" value={notifPrefs.times[p]} onChange={(e) => onSetPeriodTime(p, e.target.value)} className="w-24 bg-transparent text-right font-mono text-sm outline-none" />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-2">{t.notifTimingTitle}</p>
              <div className="space-y-1.5">
                <label className={`flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 transition-colors ${notifPrefs.timing === "before" ? "border border-primary/25 bg-primary/10" : "bg-secondary"}`}>
                  <input type="radio" name="nt" checked={notifPrefs.timing === "before"} onChange={() => onSetNotif("timing", "before")} className="shrink-0 accent-[#1f6f63]" />
                  <input type="number" min={1} max={120} value={notifPrefs.minBefore} onClick={() => onSetNotif("timing", "before")} onChange={(e) => onSetNotif("minBefore", Math.max(1, Number(e.target.value)))} className="w-10 shrink-0 rounded-lg border border-border bg-card px-1 py-1 text-center font-mono text-sm outline-none" />
                  <span className="flex-1 text-sm">{t.minBefore}</span>
                </label>
                <label className={`flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 transition-colors ${notifPrefs.timing === "at" ? "border border-primary/25 bg-primary/10" : "bg-secondary"}`}>
                  <input type="radio" name="nt" checked={notifPrefs.timing === "at"} onChange={() => onSetNotif("timing", "at")} className="shrink-0 accent-[#1f6f63]" />
                  <span className="flex-1 text-sm">{t.timingAt}</span>
                </label>
                <label className={`flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 transition-colors ${notifPrefs.timing === "after" ? "border border-primary/25 bg-primary/10" : "bg-secondary"}`}>
                  <input type="radio" name="nt" checked={notifPrefs.timing === "after"} onChange={() => onSetNotif("timing", "after")} className="shrink-0 accent-[#1f6f63]" />
                  <span className="flex-1 text-sm">{t.timingAfter}</span>
                  <input type="number" min={1} max={180} value={notifPrefs.minAfter} onClick={() => onSetNotif("timing", "after")} onChange={(e) => onSetNotif("minAfter", Math.max(1, Number(e.target.value)))} className="w-10 shrink-0 rounded-lg border border-border bg-card px-1 py-1 text-center font-mono text-sm outline-none" />
                  <span className="shrink-0 text-sm">{t.minAfter}</span>
                </label>
              </div>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-2">{t.notifContentTitle}</p>
              <div className="space-y-1.5">
                <label className={`flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 transition-colors ${notifPrefs.format === "general" ? "border border-primary/25 bg-primary/10" : "bg-secondary"}`}>
                  <input type="radio" name="nf" checked={!notifPrefs.format || notifPrefs.format === "general"} onChange={() => onSetNotif("format", "general") as any} className="shrink-0 accent-[#1f6f63]" />
                  <span className="flex-1 text-sm">{t.contentGeneral}</span>
                </label>
                <label className={`flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 transition-colors ${notifPrefs.format === "detailed" ? "border border-primary/25 bg-primary/10" : "bg-secondary"}`}>
                  <input type="radio" name="nf" checked={notifPrefs.format === "detailed"} onChange={() => onSetNotif("format", "detailed") as any} className="shrink-0 accent-[#1f6f63]" />
                  <span className="flex-1 text-sm">{t.contentDetailed}</span>
                </label>
              </div>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-2">{t.missedSection}</p>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between rounded-2xl bg-secondary px-4 py-2.5"><span className="text-sm">{t.generalReminder}</span><Toggle on={notifPrefs.missedAlert} onToggle={() => onSetNotif("missedAlert", !notifPrefs.missedAlert)} /></div>
              </div>
            </div>
            </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
