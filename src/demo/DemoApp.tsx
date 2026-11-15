import { useEffect, useState } from 'react';
import App from '../app/App';
import { resetDemo } from './seed';
import { scheduleNotification } from '../app/notifications';
import type { NotificationRecord } from '../app/notifications';
import './demo.css';
export default function DemoApp() {
  const [reminder, setReminder] = useState<NotificationRecord | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const receive = (event: Event) => {
      setReminder((event as CustomEvent<NotificationRecord>).detail);
      setPending(false);
    };
    window.addEventListener('digimed-demo:reminder', receive);
    return () => window.removeEventListener('digimed-demo:reminder', receive);
  }, []);
  return <div className="demo-shell">
    <aside className="demo-toolbar" aria-label="Demo controls">
      <div className="demo-toolbar-inner">
        <div className="demo-description"><strong>DigiMed · Demo</strong><span>Fictional data · reminders simulated while open</span></div>
        <div className="demo-actions">
          <button disabled={pending} onClick={async () => {
            setPending(true);
            await scheduleNotification({ id: 'presenter-preview', title: 'Medication reminder', body: 'Time for your medication. This is a demo reminder.', scheduledAt: new Date(Date.now() + 1500).toISOString() });
          }}>{pending ? 'Keep this page open…' : 'Preview reminder'}</button>
          <button onClick={() => {
            if (window.confirm('Reset all demo changes and restore the sample patient?')) {
              resetDemo(); window.location.reload();
            }
          }}>Reset demo</button>
        </div>
      </div>
    </aside>
    <div className="demo-app"><App /></div>
    {reminder && <div className="demo-reminder" role="status" aria-live="polite">
      <div><small>SIMULATED REMINDER</small><strong>{reminder.title}</strong><p>{reminder.body}</p></div>
      <button aria-label="Dismiss reminder" onClick={() => setReminder(null)}>×</button>
    </div>}
  </div>;
}
