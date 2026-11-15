# DigiMed browser demo

A standalone snapshot of the current DigiMed medication app UI, prepared for Figma Make and presentations in iPhone Safari. This is a demonstration with fictional patient and practice data. No backend, account, API key, or native build tools are needed.

## Run locally

Use Node.js 22 LTS or later.

```sh
npm ci
npm run dev
```

Production build: `npm run build` (output: `dist`). Preview the build with `npm run preview`. Run the checks with `npm test`.

## Import and publish in Figma Make

1. Create a **new Figma Make file** so the original project stays available.
2. Select **Clone from GitHub** and use `https://github.com/M4anuel/medicationappdemo` (branch `main`). A public repository can also be cloned by URL where that option is available.
3. Let Make install the dependencies and run the app. This repository's root contains `package.json` and `index.html`; the build command is `npm run build` and the output folder is `dist`.
4. Check the preview, then select **Publish**. Share the published URL with your friend and open it directly in Safari. Camera access should be tested on the published HTTPS page; Make's embedded preview may restrict it.

Figma account/seat and organization publishing settings apply. See [Git import](https://help.figma.com/hc/en-us/articles/44220165255063-Use-Git-with-Figma-Make-and-code-layers) and [publishing](https://help.figma.com/hc/en-us/articles/31304586129559-Publish-update-or-unpublish-a-Figma-Make-file).

Suggested initial prompt:

> Run this existing React/Vite browser demo as provided. Preserve its current UI and app flows. Read guidelines/Guidelines.md. Keep reminders as foreground simulations, orders local, and all data fictional. Do not add native Capacitor dependencies or a backend. Fix only issues needed to preview and publish it.

## Updating the published demo

Commit future demo changes to this repository. In Figma Make, pull the updated `main` branch through its Git controls, resolve any conflicts, check the preview, and publish an update. GitHub pushes alone do not update the published website. If you edit in Make, push those changes or open a pull request back to this repository before making further local changes. Keep one shared Git history to avoid overwriting changes.

This repository is an independent snapshot. Updates to the original native application do not automatically appear here. Port selected UI changes into this repository, keeping the browser adapters in `src/demo`, `src/app/notifications.ts`, `src/app/storage.ts`, `src/app/mediplan-pdf.ts`, and the local order preview in `OrderDialog.tsx`.

## Presentation walkthrough

1. The first visit loads Doris Muster, an active medication plan, cabinet stock, and 45 days of fictional intake history relative to today's date.
2. Explore today's doses and the calendar; record and undo an intake.
3. Open the medicine cabinet and prepare a demo order. **Preview demo order** stays in the page; **Save demo order** records it locally. No email is sent or mail app opened.
4. Use **Preview reminder** in the top bar to show a simulated reminder after about 1.5 seconds. Settings also has the app's five-second reminder test.
5. In Settings, add Lukas Meier or Elena Rossi to demonstrate multiple patients, change language, or view/share a plan PDF.
6. Use **Reset demo** before the next presentation. It clears this demo's data only and reloads the sample patient.

## Browser behavior

- Reminders are simulated inside the page while it is open and visible. There are no system notifications, push service, or background/closed-browser reminders.
- Data stays in this browser's localStorage under `digimed-demo:` keys. Different devices have independent state. Reloading preserves changes; reset restores sample data. Storage must be enabled.
- PDF export opens a browser tab, or downloads a PDF if popups are blocked. On iPhone, use Safari's PDF/share controls. Exported plans contain the demo patient information.
- QR camera scanning requires HTTPS and camera permission. A published page may support it even when the embedded Make preview does not. Use demo QR codes only.
- The app has no server sync and no offline service worker. Fonts load from Google Fonts; system fallbacks apply if unavailable.
- German, English, and French are the main app languages. Italian and Spanish include existing English fallbacks. Presenter controls use English.
- Intended for fictional demonstrations. Do not enter real patient information into this public demo.

## Project contents

`src/app` and `src/styles` preserve the developed application and design. `src/demo` adds the presenter toolbar, repeatable seed data, and notification display. There are no Android projects, signing files, native dependencies, environment secrets, or original repository history in this snapshot.
