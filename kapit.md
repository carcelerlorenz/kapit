# Kapit

Emergency reporting PWA for Barangay NBBS Dagat-Dagatan. A real community project built by a resident for the barangay, not a school capstone.

- Name: "Kapit" (manifest `short_name`), full name "Kapit Dagat-Dagatan". Poster line: "Kapit · Emergency app ng Barangay NBBS Dagat-Dagatan". Tagline: "Isang pindot, tulong agad."
- UI language: Tagalog (everyday Filipino) by default. Resident app also has English, Bisaya (ceb), Ilokano (ilo), Hiligaynon (hil), Bikol (bcl), Waray (war), Kapampangan (pam) and Chavacano (cbk), picked from a full-screen list (`LANGUAGES` in `src/i18n/index.js`). Missing texts fall back to Tagalog. The regional translations are drafts and must be checked by native speakers before launch. The dashboard has the same languages and picker (`src/components/LanguageButton.jsx`). All UI text lives in `src/i18n/*.json`; never hard-code strings in components.
- In the UI, call the people who handle reports "barangay staff", never "BDRRMC" (BDRRMC is fine in code comments and these docs).
- Dashboard uses compact desk sizes (15px), header / toolbar / filters rows; on 861px+ only the report list scrolls. New reports pop up as cards at the top (`src/dashboard/ReportToasts.jsx`; Critical stay until viewed, others fade after 20s). Alarm (loud, through a compressor in `src/dashboard/alarm.js`): siren for new Critical reports (repeats), urgent beeps for other emergencies, chime for complaints; the on/off choice is remembered per account (localStorage) and sound unlocks silently on the first click.
- Report/complaint cards use small flat SVG illustrations (`src/components/TypeScene.jsx`), not photos.
- Look: light, calm, high-contrast theme for seniors with red only as the accent (tokens in `src/index.css` `:root`, shared by the dashboard; the user tried a dark theme and chose light), Inter font (bundled, `@fontsource-variable/inter`), medium weights and sentence case (no ALL CAPS text except acronyms like SMS/GPS), Lucide line icons (type icons and colors in `src/components/typeIcons.js`, no emoji), one column on phones and two columns from 768px. Report/complaint types are picture cards, each with its own color (`TYPE_COLORS`), so none stands out.
- Design for seniors and PWDs first: big text and buttons, icons plus words, few choices per screen, no typing required to report.

## Stack

- React 19 + Vite 6 + vite-plugin-pwa, plain CSS (`src/index.css`)
- Planned: Firebase (Auth, Firestore, Storage, Cloud Functions, Cloud Messaging, Hosting) under a barangay-owned Gmail; Leaflet + OpenStreetMap for the dashboard map; Semaphore SMS API called only from Cloud Functions (never expose the API key in the app)

## How the system works

1. Resident holds the EMERGENCY button 1s, picks a type, optionally adds photo and notes (no people count). GPS is taken once per report (no tracking). Auto-sends after `AUTO_SEND_SECONDS` (in `src/config.js`); every tap or keystroke restarts the countdown, and it pauses while the camera or another app is open. Photo or video is previewed on the phone but not uploaded yet (Storage needs the Blaze plan).
2. Residents follow their reports later: Home shows an "in progress" banner and "Mga report ko" (`src/screens/MyReports.jsx`, `watchMyReports` queries `reports` by `reporterUid`), only once the phone has sent a report.
3. Complaints ("Mag-report ng reklamo" on Home): noisy neighbor (incl. late videoke), drinking on the street, fights, garbage, blocked road, stray animals, other (`COMPLAINT_TYPES` in `src/config.js`). Same screens and `reports` collection with `kind: 'complaint'`; never auto-sent, always normal priority (no alarm), no people count; dashboard filters Emergency/Reklamo. Anti-spam: per phone per Philippine day, `COMPLAINTS_PER_DAY` (2) and `EMERGENCIES_PER_DAY` (5, high on purpose) in `src/config.js`, enforced in firestore.rules via `limits/{uid}` `{ day: 20261109, complaints, emergencies, lastReport, updatedAt }` written in the same batch as every app report. Past the emergency limit, or from a phone blocked by leaders (`blocked/{uid}`, "I-block ang phone" on the report card, logged), the Details screen shows only a notice and a Home button (no form, no GPS; the user removed the Call/Text buttons there). The dashboard shows a phone code per app report (`src/dashboard/devices.js`, "Phone K7F2 · 3 report · 1 hindi tinanggap", tap to show only that phone) and warns from the 3rd emergency of the day from one phone. Clearing browser data gives a new code and resets the count; App Check is what stops scripts.
4. No internet: open the phone's SMS app with a ready message to the barangay number.
5. Priority is rule-based (type + keywords), not AI.
6. BDRRMC (Barangay Disaster Risk Reduction and Management Committee) staff verify reports on a web dashboard (Pending / Verified / Rejected / Resolved), dispatch tanods by two-way radio, and encode reports received by radio, phone or walk-in (`source` field).
7. Radio stays the backup when power and signal are down; Kapit adds records, locations and resident access.
8. Barangay alerts: staff post Paalala / Babala / Mapanganib from the dashboard (`src/dashboard/AlertsPanel.jsx`, Firestore `alerts`, public read); they show live on every resident's Home until staff end them. Staff can download the current report list as CSV for Excel (`src/dashboard/exportCsv.js`).
9. Data Privacy Act (RA 10173): privacy notice on first open (`src/screens/Privacy.jsx`, one tap, never blocks an emergency; reopen from Home), minimal data, role-based access to the vulnerable-residents list. Wording should be reviewed by the barangay before launch.

## Status

Done: home screen, type picker, details with auto-send and SMS fallback, sent screen with tracker, Tagalog/English switch, PWA manifest.

Firebase is wired in: `src/services/firebase.js` (config from `.env.local`, see `.env.example`; anonymous sign-in for residents), `saveReport()` writes to Firestore `reports` with a 10s timeout and keeps a localStorage copy; if sending fails the Sent screen offers SMS. Rules in `firestore.rules`, hosting in `firebase.json`. Details screen watches GPS only while open and shows a Leaflet map with accuracy ring (`src/components/LocationMap.jsx`, lazy-loaded). Sent screen follows the report status live (`watchReportStatus`). App Check (Fraud Defense, i.e. reCAPTCHA Enterprise, score-based) turns on when `VITE_RECAPTCHA_SITE_KEY` is set; key registered in App Check, and `npm run dev` uses the registered debug token `VITE_APPCHECK_DEBUG_TOKEN` (.env.local only, never in the build). Not enforced yet. Photo upload to Storage not done yet. Next:

1. Real hotline and SMS numbers in `src/config.js`
2. Firebase project `kapit-58430` is live (asia-southeast1). Pending: reCAPTCHA key + App Check enforcement
3. Done: "Ligtas ako" saves to Firestore `checkins` (uid, one-time location, time) with SMS fallback `KAPIT LIGTAS`
4. Done (staff side): dashboard at `/dashboard` (`src/dashboard/`, lazy-loaded), email/password login, role in Firestore `staff/{uid}` `{ name, role: superadmin|captain|admin|staff, active }`. Roles: Super Admin and Kapitan (only one; option disabled when taken) have full powers (all accounts, alerts, delete reports, logs), but only a Super Admin can change another Super Admin; Admin (reports, alerts, Staff accounts, logs); Staff (handle, encode, download reports). Enforced in firestore.rules (`isAdmin`, `isSuperAdmin`, `canHandleRole`). Activity log in Firestore `logs` (`src/services/logs.js`, `src/dashboard/LogsPanel.jsx`): written by the client for each action, read by leaders, never changed; a staff member could skip writing one, so a Cloud Function would make it tamper-proof. Dashboard panels open as pop-ups (`src/dashboard/Modal.jsx`). Admins can remove someone from the staff list (deleting the Auth login itself needs the console or a Cloud Function). Temporary password = first name + 5 digits (`Jes-48213`) managed by admins in the dashboard Staff panel (`src/dashboard/StaffPanel.jsx`: admin sets a temporary password, e.g. `Kapit-4821-Lomi`, via a second Firebase app; staff doc has `mustChangePassword: true` and `src/dashboard/ChangePassword.jsx` forces a new password on first login; change role, turn off; staff can only clear their own `mustChangePassword`). Rules enforce it. Still to do: resident login
5. Done: BDRRMC dashboard with list + map, verify/dispatch/resolve/reject, manual encoding (radio/phone/walk-in), alarm sound + notification for new Critical reports, "Ligtas ako" map layer
6. Version 2: SMS alerts by purok, buddy system for seniors, vulnerable-residents registry, evacuation centers, voice notes, Simple Mode, report export

## Commands

- `npm install`, `npm run dev` (http://localhost:5173), `npm run lint`, `npm run build`
- `npm run deploy:rules` deploys `firestore.rules` to `kapit-58430` (CLI is a dev dependency; needs `npx firebase login` once). `npm run deploy` builds and deploys everything incl. Hosting: ask the user first.
