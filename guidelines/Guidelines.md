# DigiMed browser demo

- Preserve the existing React UI, colors, typography, and medication, calendar, cabinet, vacation, and settings flows unless explicitly asked to change them.
- This is a browser-only demo for iPhone Safari and desktop browsers. Keep the Vite build working without native build tools or Capacitor packages.
- Use fictional patients and practices only. Keep sample dates relative to the current date.
- All application storage keys must start with `digimed-demo:`. Reset only that namespace; never clear all localStorage.
- Reminders are foreground in-page simulations. Label them clearly and do not claim background or native delivery.
- Keep ordering entirely local: never send email, open a mail app, or contact a practice.
- Retain the always-visible reset and reminder-preview controls. Preserve safe-area spacing and scrollable content on narrow screens.
- Preserve browser PDF export and QR import. Camera access may only work on the published HTTPS site, not in an embedded preview.
- Do not add authentication, databases, analytics, secrets, or paid services unless requested.
- Run `npm test` and `npm run build` after functional changes.
