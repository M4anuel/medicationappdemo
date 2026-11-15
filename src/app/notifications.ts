import type { Lang } from './types';

export type NotificationRecord = {
  id: string; mediplanId?: string; title: string; body?: string;
  scheduledAt: string; repeat?: 'daily' | null;
};
const KEY = 'digimed-demo:notifications';
let ticker: ReturnType<typeof setInterval> | undefined;
let language: Lang = 'de';
export function setNotificationLanguage(lang: Lang) { language = lang; }
export async function listScheduledNotifications(): Promise<NotificationRecord[]> {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function save(records: NotificationRecord[]) { localStorage.setItem(KEY, JSON.stringify(records)); }
async function deliverDueNotifications() {
  const remaining: NotificationRecord[] = [];
  const now = Date.now();
  for (const record of await listScheduledNotifications()) {
    const due = new Date(record.scheduledAt);
    if (!Number.isFinite(due.getTime())) continue;
    if (due.getTime() > now) { remaining.push(record); continue; }
    window.dispatchEvent(new CustomEvent('digimed-demo:reminder', { detail: {
      ...record, body: record.body || (language === 'de' ? 'Zeit für Ihre Medikamente.' : 'Time to take your medication.'),
    } }));
    if (record.repeat === 'daily') {
      do { due.setDate(due.getDate() + 1); } while (due.getTime() <= now);
      remaining.push({ ...record, scheduledAt: due.toISOString() });
    }
  }
  save(remaining);
}
export async function initNotifications() {
  if (ticker === undefined) ticker = setInterval(() => {
    if (document.visibilityState !== 'hidden') void deliverDueNotifications();
  }, 500);
}
// This enables only the foreground simulation, never system notifications.
export async function requestNotificationPermissions() { return true; }
export async function scheduleNotification(record: NotificationRecord) {
  save([...(await listScheduledNotifications()).filter((item) => item.id !== record.id), record]);
  await initNotifications();
}
export async function cancelNotification(id: string) {
  save((await listScheduledNotifications()).filter((item) => item.id !== id));
}
export async function updateNotification(record: NotificationRecord) { await scheduleNotification(record); }
export async function clearAllScheduledNotifications() { localStorage.removeItem(KEY); }
export default { initNotifications, scheduleNotification, listScheduledNotifications };
