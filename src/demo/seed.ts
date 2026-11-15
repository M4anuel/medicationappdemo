import { demoMediplanPresets, meds } from '../app/data';
import { getScheduledDosesForDate } from '../app/calendar-status';
import type { DoseTakenState, Mediplan } from '../app/types';
export const DEMO_PREFIX = 'digimed-demo:';
const VERSION_KEY = `${DEMO_PREFIX}seed-version`;
function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function seedDemo(now = new Date()) {
  if (localStorage.getItem(VERSION_KEY)) return;
  const start = new Date(now);
  start.setDate(start.getDate() - 45);
  const from = dateKey(start);
  const plan: Mediplan = {
    ...structuredClone(demoMediplanPresets[0].plan),
    id: 'demo-doris-browser', name: `${demoMediplanPresets[0].plan.name} (Demo)`,
    importedAt: from, activeFrom: from, activeUntil: null,
    activationPeriods: [{ from, until: null }], activationType: 'manual',
    planKind: 'replacement', isActive: true,
  };
  const history: Record<string, Record<string, DoseTakenState>> = {};
  for (let daysAgo = 45; daysAgo >= 1; daysAgo--) {
    const day = new Date(now);
    day.setDate(day.getDate() - daysAgo);
    const key = dateKey(day);
    const states: Record<string, DoseTakenState> = {};
    const doses = getScheduledDosesForDate(key, [plan]);
    doses.forEach((dose, index) => {
      if (daysAgo % 13 === 0 && index >= doses.length - 2) return;
      states[dose.id] = daysAgo % 6 === 0 && index === 0 ? 'delayed' : 'taken';
    });
    history[key] = states;
  }
  // Today's doses remain interactive for the presentation.
  localStorage.setItem(`${DEMO_PREFIX}mediplans`, JSON.stringify([plan]));
  localStorage.setItem(`${DEMO_PREFIX}dose-history`, JSON.stringify(history));
  localStorage.setItem(`${DEMO_PREFIX}cabinet`, JSON.stringify(meds));
  localStorage.setItem(VERSION_KEY, '1');
}
export function resetDemo() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(DEMO_PREFIX)) localStorage.removeItem(key);
  }
  seedDemo();
}
