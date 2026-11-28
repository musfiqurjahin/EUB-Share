# EUB Notes — codebase guide

Plain JavaScript (no framework) + Firebase (Auth + Firestore) + Vite. Every source file starts with a comment block
(what it does, **HOW TO EXTEND**), and `src/config.js` holds the settings you will change most.

## Folder map
```
index.html            page shell, fonts, early theme script (no flash)
firestore.rules       security rules  ← deploy after changing
src/
  main.js             entry: theme → auth → router
  router.js           URL → page (add a page = one line)
  config.js           brand, banner text, file/note limits, reserved usernames
  style.css           ALL styling (index at the top; last sections win)
  prose.css           look of note content (editor, view, PDF, print)
  lib/                logic (no UI): firebase, auth, db (users+notes), files, search, export, images…
  components/         reusable UI: navbar, footer, cover, banner, fileList, headerSearch
  editor/             TipTap extensions + toolbar
  pages/              one file per screen
```

## Data model (Firestore)
| Path | Holds |
|---|---|
| `users/{uid}` | profile: username, displayName, bio, photoURL, coverURL, links, **isPublic** |
| `usernames/{name}` | `{uid}` → unique usernames |
| `notes/{id}` | title, excerpt, visibility (`public`/`unlisted`/`private`) |
| `notes/{id}/parts/body, body_1…` | note HTML in ≤250 000-char pieces (no size limit) |
| `files/{id}` | name, size, type, visibility, chunks, ready |
| `files/{id}/chunks/0,1…` | file bytes (~900 KB each) |

Privacy: a **private account** hides profile + notes + files from everyone but the owner (enforced in the rules).

## Recipes
- **New page** → create `src/pages/foo.js` (`export default function(app){…}`), add a route in `router.js`, link it in `NAV` (navbar.js).
- **New toolbar button** → copy a `btn(...)` line in `editor/toolbar.js`; if it creates new HTML, allow it in `lib/sanitize.js`, `lib/text.js`, `lib/export.js`.
- **New profile field** → `lib/db.js` (ensureProfile/saveProfile) + `firestore.rules` (users) + `pages/profile.js`.
- **New social platform** → `SLOTS` in `pages/profile.js`, `BRANDS` in `lib/social.js`, icon in `lib/icons.js`, colour `.b-name` in `style.css`.
- **New file type** → `TYPES` in `lib/files.js` (icon, colour, preview kind).
- **Change colours** → CSS variables in `style.css` (`:root` and `[data-theme='dark']`, last "FINISHING TOUCH" block wins).
- **Change footer / names** → `BRAND` in `config.js`.
- **Restrict upload size** → `FILES.maxFileBytes` in `config.js`.

## Conventions
- Build DOM with `h('div.class', {attrs}, ...children)`; update lists with `reconcile()` / `fill()` (never innerHTML).
- Pages return a cleanup function to stop listeners.
- All note HTML passes `lib/sanitize.js` before it is shown or exported.
