# Kapit

Emergency app ng Barangay NBBS Dagat-Dagatan. *Isang pindot, tulong agad.*

A Progressive Web App (PWA): residents install it from a link or QR code, no app store needed. Tagalog by default, English optional.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173. To test the installable PWA version:

```bash
npm run build
npm run preview
```

## What works now (Version 1 starter)

- Home: hold the **EMERGENCY** button for 2 seconds, **Ligtas ako** check-in, **Tumawag sa barangay**
- Report type picker (Baha, Sunog, May naiipit, May sugatan, Pagguho ng lupa, Lindol, Iba pa)
- Details: GPS taken once, optional photo / notes / number of people, auto-send after 10 seconds
- No internet: opens the phone's SMS app with a ready-made message
- Sent screen with status tracker
- Rule-based priority (Critical / High / Normal)
- Tagalog / English switch

## Files

| File | What it is |
|---|---|
| `src/config.js` | Barangay hotline, SMS number, puroks, report types |
| `src/i18n/tl.json`, `en.json` | All app text. Edit words here, not in the code |
| `src/screens/` | The four screens |
| `src/services/reports.js` | Saving reports and priority rules |
| `vite.config.js` | PWA name, icon and colors |

## Next steps

1. Put the real hotline and SMS numbers in `src/config.js`
2. Create the Firebase project with the barangay's Gmail
3. Replace `saveReport()` with a Firestore write (reports are only saved on the phone for now)
4. Make the status tracker update live from Firestore
5. Login for residents and staff
6. BDRRMC dashboard: list + map, Verify / Reject / Resolve, manual encoding
7. Final logo as 192x192 and 512x512 PNG icons
