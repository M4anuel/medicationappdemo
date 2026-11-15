import type { Dialog, Lang, Medicine } from "../types";
import { T } from "../translations";

interface CabinetTabProps {
  cabinet: Medicine[];
  sort: string;
  onSortChange: (value: string) => void;
  orderMode: boolean;
  selectedOrderMedicines: string[];
  onToggleOrderMedicine: (name: string) => void;
  onOpenDialog: (dialog: Dialog) => void;
  onSelectMedicine: (medicine: Medicine) => void;
  lang: Lang;
}

export function CabinetTab({ cabinet, sort, onSortChange, orderMode, selectedOrderMedicines, onToggleOrderMedicine, onOpenDialog, onSelectMedicine, lang }: CabinetTabProps) {
  const t = T[lang];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <header className="mb-4">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{t.cabinetSub}</p>
        <h1 className="text-4xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{t.cabinetTitle}</h1>
      </header>
      <div className="mb-4 flex gap-2">
        <select value={sort} onChange={(e) => onSortChange(e.target.value)} className="flex-1 rounded-xl border border-border bg-card px-3 py-3">
          <option value="days">{t.sortDays}</option>
          <option value="name">{t.sortName}</option>
          <option value="amount">{t.sortAmount}</option>
        </select>
      </div>
      <div className="flex-1 overflow-y-auto pb-28 space-y-2">
        {cabinet.map((m) => {
          const days = Math.floor(m.stock / m.daily);
          const red = days <= 2;
          const amber = !red && days <= 7;
          const accent = red ? "border-l-red-500" : amber ? "border-l-amber-400" : "border-l-emerald-500";
          const chipCls = red ? "bg-red-100 text-red-700" : amber ? "bg-amber-100 text-amber-700" : "bg-emerald-50 text-emerald-700";
          const daysCls = red ? "text-red-600" : amber ? "text-amber-600" : "text-emerald-700";
          return (
            <div key={m.name} className={`flex items-center gap-3 rounded-2xl border border-border border-l-4 bg-card py-3 pl-4 pr-3 ${accent}`}>
              {orderMode && <button type="button" onClick={() => onToggleOrderMedicine(m.name)} aria-label={m.name} className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${selectedOrderMedicines.includes(m.name) ? "border-primary bg-primary text-white" : "border-border bg-card"}`}>{selectedOrderMedicines.includes(m.name) && "✓"}</button>}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{m.name}</p>
                <p className={`mt-0.5 text-xs font-medium ${daysCls}`}>{t.daysLeft(days)}</p>
              </div>
              <button onClick={() => { onSelectMedicine(m); onOpenDialog("stock"); }} className={`shrink-0 rounded-xl px-3 py-1.5 font-mono text-sm font-semibold ${chipCls}`}>
                {m.stock} ×
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
