import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { seedDemo, resetDemo } from './seed';

beforeEach(() => localStorage.clear());
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('presentation data', () => {
  it('seeds a currently active plan and 45 days of history, without overwriting edits', () => {
    seedDemo(new Date(2026, 10, 15, 12));
    const plans = JSON.parse(localStorage.getItem('digimed-demo:mediplans')!);
    expect(plans[0].activeFrom).toBe('2026-10-01');
    expect(plans[0].activeUntil).toBeNull();
    expect(Object.keys(JSON.parse(localStorage.getItem('digimed-demo:dose-history')!))).toHaveLength(45);
    localStorage.setItem('digimed-demo:mediplans', '[]');
    seedDemo();
    expect(localStorage.getItem('digimed-demo:mediplans')).toBe('[]');
  });
  it('resets orders and app state while preserving unrelated storage', () => {
    localStorage.setItem('other-app', 'keep');
    localStorage.setItem('medmanager:mediplans', 'original-app-data');
    localStorage.setItem('digimed-demo:orders', '[{}]');
    resetDemo();
    expect(localStorage.getItem('other-app')).toBe('keep');
    expect(localStorage.getItem('medmanager:mediplans')).toBe('original-app-data');
    expect(localStorage.getItem('digimed-demo:orders')).toBeNull();
    expect(JSON.parse(localStorage.getItem('digimed-demo:mediplans')!)).toHaveLength(1);
  });
});

describe('foreground reminders', () => {
  it('delivers once, advances daily reminders, and cancels pending delivery', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 15, 12));
    const { scheduleNotification, cancelNotification, listScheduledNotifications, clearAllScheduledNotifications } = await import('../app/notifications');
    const receive = vi.fn();
    window.addEventListener('digimed-demo:reminder', receive);
    try {
      const scheduledAt = new Date(Date.now() + 1000).toISOString();
      await scheduleNotification({ id: 'once', title: 'Once', scheduledAt });
      await scheduleNotification({ id: 'daily', title: 'Daily', scheduledAt, repeat: 'daily' });
      await scheduleNotification({ id: 'cancel', title: 'Cancel', scheduledAt });
      await cancelNotification('cancel');
      await vi.advanceTimersByTimeAsync(1500);
      expect(receive).toHaveBeenCalledTimes(2);
      const pending = await listScheduledNotifications();
      expect(pending.map((item) => item.id)).toEqual(['daily']);
      expect(new Date(pending[0].scheduledAt).getDate()).toBe(16);
      await clearAllScheduledNotifications();
      await vi.advanceTimersByTimeAsync(86_400_000);
      expect(receive).toHaveBeenCalledTimes(2);
    } finally { window.removeEventListener('digimed-demo:reminder', receive); }
  });
});
