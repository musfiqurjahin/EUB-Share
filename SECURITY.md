# Security guide — EUB Notes

Anyone can *copy the front-end files* of any website (View Source, DevTools, site downloaders) — nothing can stop that.
What you CAN do is make sure a copy is **useless against your backend**, and that nobody can read or change data they should not.
This update does that in 4 layers. Layers 1 and 2 are already in the code; layers 3 and 4 are 10 minutes of clicking in the consoles.

## 1. Security headers + Content-Security-Policy (done — `firebase.json`)
Deployed with the site: strict CSP (no inline scripts, no foreign scripts, no embedding in other sites), HSTS, no clickjacking,
camera only for your own site (needed by /verifying). If a page ever breaks after deploy, open the browser console (F12), read
which source the CSP blocked, add it to the `Content-Security-Policy` value in `firebase.json`, and redeploy.
(Emergency switch: rename the header key to `Content-Security-Policy-Report-Only` — it then only logs, never blocks.)

## 2. Firestore rules (done — `firestore.rules`)
Whitelisted fields everywhere, owner/admin checks, badge + suspension only writable by admins, files capped at 200 MB each
(edit `209715200` in the rules to change it). Test them any time: Firebase console → Firestore → Rules → **Rules Playground**.

## 3. App Check with reCAPTCHA v3 — makes a copy of your site unable to use YOUR backend
1. Go to https://www.google.com/recaptcha/admin → **Create** → type **reCAPTCHA v3** → domains: `eub-cse.web.app`, `eub-cse.firebaseapp.com`, `localhost` → submit. You get a **site key** and a **secret key**.
2. Firebase console → **App Check** → *Apps* → your web app → **reCAPTCHA v3** → paste the **secret key** → Save.
3. Paste the **site key** into `src/config.js` → `SECURITY.recaptchaSiteKey`. Then `npm run build` and `firebase deploy`.
4. Firebase console → App Check → *APIs* → watch **Cloud Firestore** and **Authentication**: when the graph shows (almost) all requests as **verified**, click **Enforce** on both.
   Do NOT enforce before that — real visitors with an old cached version would be locked out until they refresh.
5. Local development (`npm run dev`): the browser console prints an *App Check debug token* — add it under App Check → *Manage debug tokens*.
6. **Admin desktop app:** App Check → *Manage debug tokens* → add a new random token (any UUID) → paste the same token in the Admin app → **Settings → App Check debug token** → Save.

## 4. Restrict the API key (Google Cloud console)
https://console.cloud.google.com/apis/credentials (project `eub-cse`) → the **Browser key** (auto created by Firebase):
* **Application restrictions → Websites:** `https://eub-cse.web.app/*`, `https://eub-cse.firebaseapp.com/*`, `http://localhost:5173/*`
  (the Admin app sends the `https://eub-cse.web.app/` referer, so it keeps working).
* **API restrictions:** Identity Toolkit API, Token Service API, Cloud Firestore API, Firebase Installations API, Firebase App Check API.
Also: Firebase console → **Authentication → Settings → Authorized domains** → keep only your own domains.

## Good habits
* ID-card photos are sensitive: after approving a student, use **Delete ID photos** in the Admin app (the record and the badge stay).
* Keep the `admins` list tiny; every admin can add other admins. Use strong, unique passwords + 2-step verification on those Google/Firebase accounts.
* `npm audit` may still list "high" items for `firebase`/`grpc-js`: they affect the *Node server* SDK code, not the browser bundle you ship.
  The suggested "fix" is a downgrade to Firebase 9, which is worse — leave it and just update Firebase normally when new versions come out.
* Never put real secrets (bot tokens, service-account keys) in this project: everything in `src/` is public to every visitor.
