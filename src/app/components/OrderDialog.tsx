import { CircleHelp, Mail, Search, Star } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang, MedicationOrder, Mediplan, PatientProfile, Practice } from "../types";
import {
  derivePatientProfiles,
  effectiveOrderStatus,
  hasRecentDuplicateOrder,
  loadFavoritePracticeIds,
  loadOrders,
  orderItemsByPatient,
  practices,
  saveFavoritePracticeIds,
  saveOrders,
  savePatientProfile,
} from "../ordering";
import { T } from "../translations";
import { DialogShell } from "./DialogShell";
import { formatDateTime } from "../date-format";

interface OrderDialogProps {
  lang: Lang;
  mediplans: Mediplan[];
  selectedMedicineNames: string[];
  onClose: () => void;
  onOrdered: () => void;
}

function plusDays(iso: string, days: number) {
  const date = new Date(iso);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function OrderDialog({ lang, mediplans, selectedMedicineNames, onClose, onOrdered }: OrderDialogProps) {
  const t = T[lang];
  const profiles = useMemo(() => derivePatientProfiles(mediplans), [mediplans]);
  const itemGroups = useMemo(() => orderItemsByPatient(mediplans, selectedMedicineNames), [mediplans, selectedMedicineNames]);
  const availableProfiles = profiles.filter((profile) => itemGroups.has(profile.id));
  const [profileId, setProfileId] = useState(availableProfiles[0]?.id || "");
  const baseProfile = availableProfiles.find((profile) => profile.id === profileId) || availableProfiles[0];
  const [profile, setProfile] = useState<PatientProfile | null>(baseProfile || null);
  const [practiceId, setPracticeId] = useState("");
  const [query, setQuery] = useState("");
  const [practiceSearchOpen, setPracticeSearchOpen] = useState(false);
  const [favorites, setFavorites] = useState(loadFavoritePracticeIds);
  const [orders, setOrders] = useState(loadOrders);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [packageSizes, setPackageSizes] = useState<Record<string, "large" | "small">>({});
  const [detailsOrder, setDetailsOrder] = useState<MedicationOrder | null>(null);
  const practiceSectionRef = useRef<HTMLElement>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const selectedPractice = practices.find((practice) => practice.id === practiceId);
  const items = (itemGroups.get(profile?.id || "") || []).map((item) => ({ ...item, quantity: quantities[item.medicineName] || 1, packageSize: packageSizes[item.medicineName] || "large" }));
  const matchingPractices = practices
    .filter((practice) => `${practice.name} ${practice.city}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    .sort((a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)) || a.name.localeCompare(b.name));
  const visiblePractices = practiceSearchOpen ? matchingPractices : matchingPractices.filter((practice) => favorites.includes(practice.id));
  const activeOrders = orders.filter((order) => effectiveOrderStatus(order) === "submitted");

  useEffect(() => {
    if (!awaitingConfirmation) return;
    window.requestAnimationFrame(() => confirmationRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
  }, [awaitingConfirmation]);

  const chooseProfile = (nextId: string) => {
    setProfileId(nextId);
    setProfile(profiles.find((candidate) => candidate.id === nextId) || null);
    setPracticeId("");
    setAwaitingConfirmation(false);
  };

  const toggleFavorite = (practice: Practice) => {
    const next = favorites.includes(practice.id) ? favorites.filter((id) => id !== practice.id) : [...favorites, practice.id];
    setFavorites(next);
    saveFavoritePracticeIds(next);
  };

  const updateOrder = (id: string, status: MedicationOrder["status"]) => {
    const next = orders.map((order) => order.id === id ? { ...order, status } : order);
    setOrders(next);
    saveOrders(next);
  };

  const openEmail = () => {
    if (!profile || !selectedPractice || !profile.firstName.trim() || !profile.lastName.trim() || !profile.birthDate || !profile.phone.trim()) return;
    if (hasRecentDuplicateOrder(orders, profile.id, items) && !window.confirm(t.orderDuplicateWarning)) return;
    savePatientProfile(profile);
    setAwaitingConfirmation(true);
    // Demo orders stay on this device; no mail app or external service is opened.
  };

  const confirmSent = () => {
    if (!profile || !selectedPractice) return;
    const submittedAt = new Date().toISOString();
    const order: MedicationOrder = {
      id: `order-${Date.now()}`,
      patientProfileId: profile.id,
      patientName: `${profile.firstName} ${profile.lastName}`,
      practiceId: selectedPractice.id,
      practiceName: selectedPractice.name,
      items,
      createdAt: submittedAt,
      submittedAt,
      expiresAt: plusDays(submittedAt, 14),
      status: "submitted",
    };
    const next = [order, ...orders];
    setOrders(next);
    saveOrders(next);
    onOrdered();
    onClose();
  };

  return (
    <DialogShell onClose={onClose}>
      <div className="min-h-0 space-y-4 overflow-y-auto px-6 pb-6">
        <div><p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.orderEyebrow}</p><h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>{t.orderTitle}</h2></div>

        {activeOrders.length > 0 && <section className="space-y-2"><h3 className="text-sm font-semibold">{t.openOrders}</h3>{activeOrders.map((order) => <div key={order.id} className="flex items-start gap-2 rounded-xl border border-border bg-secondary p-3"><div className="min-w-0 flex-1"><b className="block text-sm">{order.practiceName}</b><span className="text-xs text-muted-foreground">{order.patientName} · {order.items.map((item) => item.medicineName).join(", ")}</span></div><button aria-label={t.orderDetails} onClick={() => setDetailsOrder(order)} className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-primary"><CircleHelp size={18} /></button></div>)}</section>}

        {detailsOrder && <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4"><div><h3 className="font-semibold">{t.orderDetails}</h3><p className="text-xs text-muted-foreground">{t.orderSentAt}: {formatDateTime(detailsOrder.submittedAt)}</p><p className="text-xs text-muted-foreground">{detailsOrder.practiceName} · {detailsOrder.patientName}</p></div><div className="space-y-1">{detailsOrder.items.map((item) => <p key={item.medicineName} className="text-sm">{item.medicineName}: {item.quantity} {t.packages(item.quantity)}, {item.packageSize === "small" ? t.packageSmall : t.packageLarge}</p>)}</div><div className="grid grid-cols-2 gap-2"><button onClick={() => { updateOrder(detailsOrder.id, "cancelled"); setDetailsOrder(null); }} className="rounded-xl border border-red-200 py-2.5 text-sm text-red-700">{t.orderCancel}</button><button onClick={() => { updateOrder(detailsOrder.id, "completed"); setDetailsOrder(null); }} className="rounded-xl bg-primary py-2.5 text-sm text-white">{t.orderComplete}</button></div><button onClick={() => setDetailsOrder(null)} className="w-full text-sm text-muted-foreground">{t.close}</button></section>}

        {availableProfiles.length === 0 ? <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t.orderNoPatient}</p> : <>
          <section className="space-y-2"><h3 className="text-sm font-semibold">{t.orderFor}</h3>{availableProfiles.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1">{availableProfiles.map((candidate) => <button key={candidate.id} onClick={() => chooseProfile(candidate.id)} className={`shrink-0 rounded-xl px-3 py-2 text-sm ${profile?.id === candidate.id ? "bg-primary text-white" : "bg-secondary"}`}>{candidate.firstName} {candidate.lastName}</button>)}</div>}
          {profile && <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-3"><input aria-label={t.firstName} value={profile.firstName} onChange={(event) => setProfile({ ...profile, firstName: event.target.value })} placeholder={t.firstName} className="rounded-lg bg-card px-3 py-2" /><input aria-label={t.lastName} value={profile.lastName} onChange={(event) => setProfile({ ...profile, lastName: event.target.value })} placeholder={t.lastName} className="rounded-lg bg-card px-3 py-2" /><input aria-label={t.birthDate} type="date" value={profile.birthDate} onChange={(event) => setProfile({ ...profile, birthDate: event.target.value })} className="rounded-lg bg-card px-3 py-2" /><input aria-label={t.phone} type="tel" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} placeholder={t.phone} className="rounded-lg bg-card px-3 py-2" /></div>}</section>

          <section className="space-y-2"><h3 className="text-sm font-semibold">{t.selectedMedication}</h3>{items.map((item) => <div key={item.medicineName} className="rounded-xl bg-secondary px-3 py-3"><div className="flex items-start justify-between gap-3"><b className="min-w-0 truncate text-sm">{item.medicineName}</b><div className="flex shrink-0 items-center gap-1"><button aria-label={t.decreasePackages} onClick={() => setQuantities((current) => ({ ...current, [item.medicineName]: Math.max(1, item.quantity - 1) }))} className="grid size-8 place-items-center rounded-lg bg-card text-lg">-</button><input aria-label={t.packageCount} type="number" inputMode="numeric" min="1" max="20" value={item.quantity} onChange={(event) => setQuantities((current) => ({ ...current, [item.medicineName]: Math.min(20, Math.max(1, Number(event.target.value) || 1)) }))} className="w-10 rounded-lg bg-card py-1.5 text-center font-mono text-sm" /><button aria-label={t.increasePackages} onClick={() => setQuantities((current) => ({ ...current, [item.medicineName]: Math.min(20, item.quantity + 1) }))} className="grid size-8 place-items-center rounded-lg bg-card text-lg">+</button></div></div><div className="mt-2 grid grid-cols-2 rounded-lg bg-card p-1"><button onClick={() => setPackageSizes((current) => ({ ...current, [item.medicineName]: "large" }))} className={`rounded-md py-1.5 text-xs ${item.packageSize === "large" ? "bg-primary text-white" : "text-muted-foreground"}`}>{t.packageLarge}</button><button onClick={() => setPackageSizes((current) => ({ ...current, [item.medicineName]: "small" }))} className={`rounded-md py-1.5 text-xs ${item.packageSize === "small" ? "bg-primary text-white" : "text-muted-foreground"}`}>{t.packageSmall}</button></div><p className="mt-1 text-right text-[11px] text-muted-foreground">{t.packages(item.quantity)}</p></div>)}</section>

          <section ref={practiceSectionRef} className="scroll-mt-2 space-y-2"><h3 className="text-sm font-semibold">{t.orderPractice}</h3><div className="flex items-center gap-2 rounded-xl bg-input-background px-3"><Search size={17} /><input value={query} onFocus={() => { setPracticeSearchOpen(true); window.requestAnimationFrame(() => practiceSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }} onChange={(event) => { setQuery(event.target.value); setPracticeSearchOpen(true); }} placeholder={t.searchClinic} className="min-w-0 flex-1 bg-transparent py-3 outline-none" /></div>{!practiceSearchOpen && <p className="text-xs text-muted-foreground">{favorites.length ? t.favoritePracticesHint : t.noFavoritePractices}</p>}<div className="space-y-2">{visiblePractices.map((practice) => <div key={practice.id} className={`flex items-center gap-2 rounded-xl border p-3 ${practiceId === practice.id ? "border-primary bg-primary/5" : "border-border bg-card"}`}><button onClick={() => setPracticeId(practice.id)} className="min-w-0 flex-1 text-left"><b className="block truncate text-sm">{practice.name}</b><span className="text-xs text-muted-foreground">{practice.city} · {practice.email}</span></button><button aria-label={t.favoritePractice} onClick={() => toggleFavorite(practice)} className={`grid size-9 place-items-center rounded-full ${favorites.includes(practice.id) ? "text-amber-500" : "text-muted-foreground"}`}><Star size={18} fill={favorites.includes(practice.id) ? "currentColor" : "none"} /></button></div>)}</div></section>

          {profile && selectedPractice && <label className="block text-xs text-muted-foreground">{t.patientNumberOptional}<input value={profile.practicePatientNumbers[selectedPractice.id] || ""} onChange={(event) => setProfile({ ...profile, practicePatientNumbers: { ...profile.practicePatientNumbers, [selectedPractice.id]: event.target.value } })} className="mt-1 w-full rounded-xl bg-input-background px-3 py-3 text-foreground" /></label>}

          {awaitingConfirmation ? <div ref={confirmationRef} className="scroll-mb-2 space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3"><p className="text-sm">{"Simulate submitting this demo order? No email will be sent."}</p><div className="flex gap-2"><button onClick={() => setAwaitingConfirmation(false)} className="flex-1 rounded-xl border border-border py-2.5">{t.notSent}</button><button onClick={confirmSent} className="flex-1 rounded-xl bg-primary py-2.5 text-white">{"Save demo order"}</button></div></div> : <button disabled={!profile || !selectedPractice || items.length === 0 || !profile.firstName.trim() || !profile.lastName.trim() || !profile.birthDate || !profile.phone.trim()} onClick={openEmail} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-primary-foreground disabled:opacity-40"><Mail size={17} /> {"Preview demo order"}</button>}
        </>}
      </div>
    </DialogShell>
  );
}
