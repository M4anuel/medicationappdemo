import { Check, FileText, Pill, ShieldCheck, Stethoscope, User } from "lucide-react";
import { periods } from "../data";
import { formatDate, formatDateTime } from "../date-format";
import { T } from "../translations";
import type { Lang, Mediplan } from "../types";
import { activePeriods, isNonDaily, isOptionalMed } from "../utils";

export type MediplanViewMode = "compact" | "detailed";

interface MediplanViewToggleProps {
  mode: MediplanViewMode;
  onChange: (mode: MediplanViewMode) => void;
  lang: Lang;
}

export function MediplanViewToggle({ mode, onChange, lang }: MediplanViewToggleProps) {
  const t = T[lang];
  return (
    <div className="grid grid-cols-2 rounded-xl bg-secondary p-1">
      <button
        type="button"
        onClick={() => onChange("compact")}
        className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
          mode === "compact" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
        }`}
      >
        {t.viewCompact}
      </button>
      <button
        type="button"
        onClick={() => onChange("detailed")}
        className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
          mode === "detailed" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
        }`}
      >
        {t.viewDetailed}
      </button>
    </div>
  );
}

interface MediplanDetailsViewProps {
  plan: Mediplan;
  lang: Lang;
  mode: MediplanViewMode;
  compactVariant?: "schedule" | "cards";
}

export function MediplanDetailsView({
  plan,
  lang,
  mode,
  compactVariant = "cards",
}: MediplanDetailsViewProps) {
  const t = T[lang];

  if (mode === "compact" && compactVariant === "schedule") {
    const nonDailyMeds = plan.medications.filter((m) => isNonDaily(m));
    return (
      <div className="space-y-2.5">
        {periods.map((p, idx) => {
          const periodKey = (["morning", "noon", "evening", "night"] as const)[idx];
          const medsForPeriod = plan.medications.filter((m) => m[periodKey]);
          return (
            <div key={p} className="rounded-2xl bg-secondary p-3">
              <div className="flex items-center justify-between">
                <b className="text-sm">{t.periodLabels[p]}</b>
                <span className="font-mono text-xs text-muted-foreground">{medsForPeriod.length}</span>
              </div>
              {medsForPeriod.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">—</p>
              ) : (
                <div className="mt-1 space-y-1">
                  {medsForPeriod.map((m, i) => (
                    <p key={`${m.name}-${i}`} className="text-sm">
                      • <b>{m.name}</b> — {m.dose}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {nonDailyMeds.length > 0 && (
          <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3">
            <b className="text-sm text-orange-900">{t.mpNonDailyLabel}</b>
            <div className="mt-1 space-y-1">
              {nonDailyMeds.map((m, i) => (
                <p key={`${m.name}-${i}`} className="text-sm text-orange-950">
                  • <b>{m.name}</b> — {m.dose} {m.instructions ? `(${m.instructions})` : ""}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === "compact") {
    return (
      <div className="space-y-2 py-2">
        {plan.medications.map((med, i) => {
          const nd = isNonDaily(med);
          const optional = isOptionalMed(med);
          return (
            <div key={i} className="rounded-2xl border border-border bg-secondary p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <b className="text-sm">{med.name}</b>
                  {med.reason && <p className="text-xs text-muted-foreground">{med.reason}</p>}
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {optional && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                      {t.trackingModeOptional}
                    </span>
                  )}
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      nd ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {nd ? t.mpNonDailyLabel : t.mpDailyLabel}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-sm font-semibold">{med.dose}</p>
              {nd ? null : <p className="text-xs text-muted-foreground">{activePeriods(med, t.periodLabels)}</p>}
              {med.instructions && <p className="mt-1 text-xs italic text-muted-foreground">{med.instructions}</p>}
              {med.prescriber && <p className="text-xs text-muted-foreground">{med.prescriber}</p>}
            </div>
          );
        })}
      </div>
    );
  }

  // Detailed / Complete View showing all CHMED23A QR code data
  const patient = plan.chmed?.patient;
  const hcPerson = plan.chmed?.healthcarePerson;
  const hcOrg = plan.chmed?.healthcareOrganization;
  const genderLabel =
    patient?.gender === 1
      ? t.chmedGenderMale
      : patient?.gender === 2
        ? t.chmedGenderFemale
        : t.chmedGenderOther;
  const addressParts = patient
    ? [
        patient.street,
        [patient.zip, patient.city].filter(Boolean).join(" "),
        patient.country,
      ].filter(Boolean)
    : [];

  return (
    <div className="space-y-3 py-2">
      {patient && (
        <section className="rounded-2xl border border-border bg-secondary/70 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-primary">
            <User size={15} />
            <h3 className="font-mono text-xs uppercase tracking-[0.18em] font-semibold">{t.chmedPatientSection}</h3>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-card p-2.5">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.firstName} / {t.lastName}</span>
              <b className="text-sm">{patient.fName} {patient.lName}</b>
            </div>
            <div className="rounded-xl bg-card p-2.5">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.birthDate}</span>
              <b className="text-sm">{patient.bdt ? formatDate(patient.bdt) : "—"}</b>
            </div>
            <div className="rounded-xl bg-card p-2.5">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedGender}</span>
              <span className="font-medium">{genderLabel}</span>
            </div>
            <div className="rounded-xl bg-card p-2.5">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.languageCardTitle}</span>
              <span className="font-mono uppercase">{patient.lng || "—"}</span>
            </div>
          </div>
          {addressParts.length > 0 && (
            <div className="rounded-xl bg-card p-2.5 text-xs">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedAddress}</span>
              <span>{addressParts.join(", ")}</span>
            </div>
          )}
          {(patient.phones?.length || patient.emails?.length) ? (
            <div className="rounded-xl bg-card p-2.5 text-xs space-y-0.5">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.phone}</span>
              {patient.phones?.map((ph, i) => <div key={i}>{ph}</div>)}
              {patient.emails?.map((em, i) => <div key={i}>{em}</div>)}
            </div>
          ) : null}
          {patient.ids?.length > 0 && (
            <div className="rounded-xl bg-card p-2.5 text-xs">
              <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedPatientIds}</span>
              {patient.ids.map((idObj, idx) => (
                <div key={idx} className="font-mono text-[11px] break-all">
                  {idObj.val} {idObj.sId ? `(${idObj.sId})` : ""}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-border bg-secondary/70 p-3.5 space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <FileText size={15} />
          <h3 className="font-mono text-xs uppercase tracking-[0.18em] font-semibold">{t.chmedDocumentSection}</h3>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-card p-2.5">
            <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedAuthor}</span>
            <span className="font-medium">
              {plan.chmed?.author === 1 ? t.chmedAuthorHc : `${t.privatePersonLabel} (${t.chmedAuthorPatient})`}
            </span>
          </div>
          <div className="rounded-xl bg-card p-2.5">
            <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedCreatedAt}</span>
            <span className="font-medium">
              {plan.chmed?.documentCreatedAt ? formatDateTime(plan.chmed.documentCreatedAt) : formatDate(plan.importedAt)}
            </span>
          </div>
          <div className="rounded-xl bg-card p-2.5">
            <span className="block text-[10px] uppercase text-muted-foreground">{t.lStart}</span>
            <span className="font-medium">{formatDate(plan.activeFrom || plan.importedAt)}</span>
          </div>
          <div className="rounded-xl bg-card p-2.5">
            <span className="block text-[10px] uppercase text-muted-foreground">{t.lEnd}</span>
            <span className="font-medium">{plan.activeUntil ? formatDate(plan.activeUntil) : t.openEnded}</span>
          </div>
        </div>
        {(hcPerson || hcOrg) && (
          <div className="rounded-xl bg-card p-2.5 text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] uppercase text-muted-foreground">
              <Stethoscope size={12} />
              <span>{t.chmedOrganization}</span>
            </div>
            {hcPerson && (
              <div className="font-semibold">
                {hcPerson.fName} {hcPerson.lName}
                {hcPerson.gln ? ` · GLN ${hcPerson.gln}` : ""}
                {hcPerson.zsr ? ` · ZSR ${hcPerson.zsr}` : ""}
              </div>
            )}
            {hcOrg && (
              <div className="text-muted-foreground">
                <span className="font-medium text-foreground">{hcOrg.name}</span>
                {hcOrg.street || hcOrg.city ? ` — ${[hcOrg.street, [hcOrg.zip, hcOrg.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}` : ""}
              </div>
            )}
          </div>
        )}
        {plan.chmed?.remark && (
          <div className="rounded-xl bg-card p-2.5 text-xs">
            <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedRemark}</span>
            <p className="italic">{plan.chmed.remark}</p>
          </div>
        )}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center gap-2 px-1 text-primary">
          <Pill size={15} />
          <h3 className="font-mono text-xs uppercase tracking-[0.18em] font-semibold">
            {t.chmedMedSection} ({plan.medications.length})
          </h3>
        </div>
        {plan.medications.map((med, i) => {
          const nd = isNonDaily(med);
          const chmed = med.chmed;
          const amountDisplay = chmed?.amount ? String(chmed.amount) : "1";
          const mealRel = chmed?.relativeToMeal ? t.chmedMealRelations[String(chmed.relativeToMeal)] : null;
          const idTypeLabel = chmed?.idType ? t.chmedIdTypes[String(chmed.idType)] : null;

          return (
            <div key={i} className="rounded-2xl border border-border bg-secondary/80 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <b className="text-base block">{med.name}</b>
                  {med.reason && <p className="text-xs text-muted-foreground">{t.lReason}: {med.reason}</p>}
                </div>
                <div className="flex flex-wrap justify-end gap-1 shrink-0">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      nd ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {nd ? t.mpNonDailyLabel : t.mpDailyLabel}
                  </span>
                  {chmed && (
                    <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {chmed.autoMed ? t.chmedAutoMed : t.chmedPrescribed}
                    </span>
                  )}
                  {chmed?.inReserve && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      {t.chmedInReserve}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-4 overflow-hidden rounded-xl border border-border bg-card text-center text-xs">
                {periods.map((p, pIdx) => {
                  const active = [med.morning, med.noon, med.evening, med.night][pIdx];
                  return (
                    <div key={p} className="border-r border-border last:border-r-0">
                      <div className="bg-secondary/60 py-1 font-mono text-[10px] uppercase text-muted-foreground">
                        {t.periodLabels[p]}
                      </div>
                      <div className={`py-2 font-mono font-semibold ${active ? "text-primary" : "text-muted-foreground"}`}>
                        {active ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Check size={12} /> {amountDisplay}
                          </span>
                        ) : (
                          "—"
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-card p-2">
                  <span className="block text-[10px] uppercase text-muted-foreground">{t.mpDoseLabel}</span>
                  <b>{med.dose || "—"}</b>
                  {chmed?.unit ? <span className="text-muted-foreground"> ({t.chmedUnit}: {chmed.unit})</span> : null}
                </div>
                <div className="rounded-xl bg-card p-2">
                  <span className="block text-[10px] uppercase text-muted-foreground">{t.lPrescribed}</span>
                  <span className="font-medium">{med.prescriber || "—"}</span>
                </div>
                {mealRel && (
                  <div className="rounded-xl bg-card p-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedMealRelation}</span>
                    <span>{mealRel}</span>
                  </div>
                )}
                {(chmed?.dtFrom || chmed?.dtTo) && (
                  <div className="rounded-xl bg-card p-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{t.lStart} / {t.lEnd}</span>
                    <span>
                      {chmed.dtFrom ? formatDate(chmed.dtFrom) : "—"} → {chmed.dtTo ? formatDate(chmed.dtTo) : t.openEnded}
                    </span>
                  </div>
                )}
                {(chmed?.routeOfAdministration || chmed?.methodOfAdministration) && (
                  <div className="rounded-xl bg-card p-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{t.chmedRoute}</span>
                    <span>{[chmed.routeOfAdministration, chmed.methodOfAdministration].filter(Boolean).join(" / ")}</span>
                  </div>
                )}
                {chmed?.id && (
                  <div className="rounded-xl bg-card p-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">
                      <ShieldCheck size={11} className="inline mr-1" />
                      {idTypeLabel || t.chmedIdType}
                    </span>
                    <span className="font-mono text-[11px] break-all">{chmed.id}</span>
                  </div>
                )}
              </div>

              {med.instructions && (
                <div className="rounded-xl bg-card p-2.5 text-xs">
                  <span className="block text-[10px] uppercase text-muted-foreground">{t.mpInstrLabel}</span>
                  <p className="mt-0.5 italic">{med.instructions}</p>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
