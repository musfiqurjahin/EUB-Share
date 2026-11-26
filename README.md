# EUB Notes

Write notes (text + photos) on your phone, open **`https://eub-cse.web.app/@yourname`** on any computer, and copy the image or text in one click.

Vite · vanilla JS · Tiptap editor · Firebase Auth (Email/Password + Google) · Firestore · Hosting.
No Firebase Storage — images are compressed in the browser and saved as base64 in Firestore.

## One-time setup
1. `npm install -g firebase-tools` then `firebase login`
2. Firebase Console (project **eub-cse**):
   - **Authentication → Sign-in method:** enable **Email/Password** and **Google**
   - **Authentication → Settings → Authorized domains:** `eub-cse.web.app` and `localhost`
   - **Firestore Database → Create database** (production mode)

## Run locally
```bash
npm install
npm run dev          # http://localhost:5173
```

## Deploy
> **Important:** this version changes `firestore.rules` (fixes the profile "insufficient permission" error and adds private accounts). Deploy the rules, not just hosting.

```bash
npm run build
firebase deploy                      # hosting + firestore rules
```
(`firebase deploy --only hosting` or `--only firestore:rules` to deploy one part.)

## How it works
- `/` login → first time you pick a **username** (profile page) → your link is `/@username`
- `/@username` public page (live list of public notes) · `/@username/<id>` a note
- On a note: hover an image → **Copy image**; hover a text block → copy icon; **Copy all**; **Download** PDF / Word / Text
- Notes are **Public** (listed on your page) or **Private**
- A note (text + images) must stay under ~960 KB; the editor shows a size meter

## Data
`users/{uid}` profile · `usernames/{name}` unique names · `notes/{id}` title/excerpt/visibility · `notes/{id}/parts/body` full HTML. Rules are in `firestore.rules`.

## What's new
- Profile save fixed (rules only validate the fields being changed)
- Account visibility: **Public / Private** (Profile → Account visibility). Private = profile and all notes show an animated "not found" page to visitors
- Dedicated social icons (GitHub, LinkedIn, Facebook, X, Instagram, YouTube, Telegram, WhatsApp + websites)
- Light / Dark / System theme (button in the top bar, login page and Profile → Appearance)
- Image previewer (click any image): zoom, next/prev, copy, download · select text → "Copy selection" · per-block copy + download
- Editor: font, size, sub/superscript, inline code, code block, justify, indent, divider, clear formatting, image size/align; every format has a remove/toggle-off
- Cover photo (Profile → About you): animated Ken-Burns + parallax, living gradient when empty; click to preview. Profile photo and cover can be previewed by anyone on the public page
- New previewer: pinch / wheel zoom, pan, rotate, 1:1, thumbnails, swipe to switch or dismiss, grows out of the thumbnail
- Motion layer: page / list entrances, glass top bar, sheen on primary buttons, theme cross-fade, login card tilt
