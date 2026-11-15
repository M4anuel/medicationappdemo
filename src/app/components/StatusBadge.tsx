import type { Lang } from "../types";
import { T } from "../translations";

interface StatusBadgeProps {
  status: string;
  lang: Lang;
}

export function StatusBadge({ status, lang }: StatusBadgeProps) {
  const t = T[lang];
  const cls = status === "taken"
    ? "bg-emerald-100 text-emerald-800"
    : status === "missed"
      ? "bg-red-100 text-red-800"
      : status === "delayed" || status === "due" || status === "untaken"
        ? "bg-orange-100 text-orange-800"
        : "bg-secondary text-muted-foreground";
  const label = status === "delayed" ? t.statusDelayed : status === "untaken" ? t.statusUntaken : status === "due" ? t.statusDue : status === "taken" ? t.statusTaken : status === "missed" ? t.statusMissed : t.statusUpcoming;
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${cls}`}>{label}</span>;
}
