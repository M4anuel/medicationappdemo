import type { Lang, Mediplan, MediplanMed } from "./types";
import { periods } from "./data";
import { T } from "./translations";
import { formatDate } from "./date-format";

export const isNonDaily = (m: MediplanMed) => !m.morning && !m.noon && !m.evening && !m.night;

export const isOptionalMed = (m: MediplanMed) =>
  m.trackingMode === "optional" || (m.trackingMode === undefined && Boolean(m.chmed?.inReserve));

export const isOwnMediplan = (mp: Mediplan) =>
  mp.id.startsWith("own-") || mp.chmed?.author === 2;

export const activePeriods = (m: MediplanMed, labels: Record<string, string>) =>
  periods.filter((_, i) => [m.morning, m.noon, m.evening, m.night][i]).map((p) => labels[p]).join(" · ");

export function generatePrintHTML(mp: Mediplan, t: (typeof T)[Lang]): string {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${mp.name}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:48px;color:#1a1a1a;max-width:860px;margin:0 auto}
  h1{font-size:24px;font-weight:700;margin-bottom:4px}
  .sub{font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.1em;margin-bottom:36px;font-family:monospace}
  table{width:100%;border-collapse:collapse;font-size:13px}
  thead{background:#f5f3ee}
  th{padding:10px 14px;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#666}
  td{padding:11px 14px;border-bottom:1px solid #eee;vertical-align:top}
  .nm{font-weight:600}.rsn{font-size:11px;color:#888;margin-top:2px}
  .db{display:inline-block;background:#e8f4f0;color:#1f6f63;border-radius:99px;padding:2px 8px;font-size:10px;font-weight:700;text-transform:uppercase}
  .pb{display:inline-block;background:#fff3ea;color:#d88448;border-radius:99px;padding:2px 8px;font-size:10px;font-weight:700;text-transform:uppercase}
  .sched{font-size:12px;color:#444;margin-top:4px}
  .print-btn{margin-top:36px;background:#1f6f63;color:#fff;border:none;padding:12px 28px;border-radius:10px;font-size:14px;cursor:pointer}
  @media print{.print-btn{display:none}}
</style></head><body>
<h1>${mp.name}</h1>
<div class="sub">${t.appName} · ${t.importedOn} ${formatDate(mp.importedAt)}</div>
<table>
  <thead><tr><th>${t.mpMedName}</th><th>${t.mpDoseLabel}</th><th>${t.mpDailyLabel}</th><th>${t.mpInstrLabel}</th><th>${t.lPrescribed}</th></tr></thead>
  <tbody>
    ${mp.medications.map((m) => {
      const nd = isNonDaily(m);
      const sched = nd
        ? `<span class="pb">${t.mpNonDailyLabel}</span>`
        : `<span class="db">${t.mpDailyLabel}</span><div class="sched">${activePeriods(m, t.periodLabels)}</div>`;
      return `<tr>
        <td><div class="nm">${m.name}</div><div class="rsn">${m.reason}</div></td>
        <td>${m.dose}</td><td>${sched}</td>
        <td>${m.instructions}</td><td>${m.prescriber}</td>
      </tr>`;
    }).join("")}
  </tbody>
</table>
<button class="print-btn" onclick="window.print()">${t.printMpBtn}</button>
</body></html>`;
}
