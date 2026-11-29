# Verified-badge update — what changed
* New page **/verifying** (src/pages/verifying.js): name, CSE batch, front/back ID photo (camera or upload), consent, live status.
* Blue tick (src/components/verifiedBadge.js) after the name on: public profile, note author line, account menu. Hover/click → card with batch + "verified since".
* Data: `verifications/{uid}` (+ `/docs/idcard` photos), `users/{uid}.verified` (admin-only write), `admins`, `adminLogs`, `settings/announcement`.
* Site-wide announcement banner (set from the Admin app). Notes now store a `parts` count.
* **firestore.rules rewritten — deploy them:**  `npm install && npm run build && firebase deploy`
* Admin app: see the separate `eub-admin.zip` (GUIDE.md).
