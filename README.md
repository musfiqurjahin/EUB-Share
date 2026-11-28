# EUB Notes

Write notes on your phone, copy them on any computer. Share one link (`/@username`)
that shows your public **notes** and **files**.

## Deploy (important — rules changed!)
```
npm install
npm run build
firebase deploy            # hosting + firestore.rules   (rules are REQUIRED for files / unlimited notes / privacy)
```
Local dev: `npm run dev`.

## What's inside
| Feature | Where |
|---|---|
| Notes (rich text, images, no size limit) | `src/pages/editor.js`, `src/pages/noteView.js`, `src/lib/db.js` |
| **Files section** (`/files`, any size, public/private per file) | `src/pages/files.js`, `src/lib/files.js`, `src/components/fileList.js` |
| Public profile with **Notes / Files** tabs | `src/pages/publicProfile.js` |
| Default **EUB-CSE cover banner** | `src/components/banner.js` (+ `src/components/cover.js`) |
| Profile, privacy (public/private), social icons, theme | `src/pages/profile.js` |
| Full-screen image previewer | `src/lib/lightbox.js` |
| Security rules | `firestore.rules` |

## Where do I change …?
Start with **`src/config.js`** — one commented file with the settings you are most likely to change:

| I want to … | Change |
|---|---|
| rename the app / logo letters | `BRAND` in `src/config.js` |
| edit the banner text | `BANNER` in `src/config.js` |
| restrict upload size (default: none) | `FILES.maxFileBytes` in `src/config.js` |
| change colours / dark mode | CSS variables at the top of `src/style.css` |
| make things bigger/smaller | last section of `src/style.css` ("COMPACT & ICONIC") |
| add a top-bar link | `NAV` in `src/components/navbar.js` + a route in `src/router.js` |
| add a social platform | `SLOTS` in `src/pages/profile.js` + `src/lib/social.js` |
| add a toolbar button | `src/editor/toolbar.js` |
| add an icon | `src/lib/icons.js` |

Every source file starts with a comment block explaining what it does.

## How files & long notes are stored (no extra Firebase product needed)
* **Files** are cut into ~900 KB pieces: `files/{id}` (info) + `files/{id}/chunks/{n}` (bytes).
  A file only becomes visible after its last piece is uploaded. Failed/cancelled uploads clean up after themselves.
* **Notes** are cut into 250 000-character pieces (`parts/body`, `body_1` …) — the old ~967 KB limit is gone.
* Your Firebase plan's free quota still applies (≈1 GiB stored, 20 000 writes/day on Spark).

## Privacy
Profile → Privacy → **Private** hides your profile, notes and files from everyone else (they see an animated "not found").
Individual files can also be public/private from the lock/globe icon on `/files`.

## Latest
Downloads (PDF / Word / text) no longer contain the note title · file **link copy** (opens the file on the public profile) ·
WhatsApp logo · footer (© + *Developed by J4H1N*) · refined theme + login. Full guide: **CODEBASE.md**.

## Note editor layout
Format options live in a **left sidebar** (docked on desktop, slide-in drawer on phones — toggle with the ☰ button). A quick strip
(undo/redo, bold, italic, underline, lists, image) stays above the page. Code: `src/pages/editor.js` (layout), `src/editor/toolbar.js` (buttons),
"EDITOR LAYOUT" section of `src/style.css`. Clicking the developer name in the footer searches the web for it (`BRAND.developerSearch`).
