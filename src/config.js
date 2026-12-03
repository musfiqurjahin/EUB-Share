/**
 * ============================================================================
 *  EUB Notes — central settings
 * ============================================================================
 *  Everything you are likely to tweak lives here, in ONE place.
 *  Change a value, save, and the whole app follows (no hunting through files).
 *
 *  Quick map of "where do I change X?"
 *  ┌────────────────────────────────┬─────────────────────────────────────────┐
 *  │ App name / logo letters        │ BRAND (below)                           │
 *  │ Default cover banner text      │ BANNER (below)                          │
 *  │ Max file size / upload speed   │ FILES (below)                           │
 *  │ How big a note may grow        │ NOTES (below)                           │
 *  │ Blocked usernames              │ USERNAME (below)                        │
 *  │ Firebase keys                  │ src/lib/firebase.js                     │
 *  │ Colours / spacing / fonts      │ src/style.css  (see the index on top)   │
 *  │ Security rules                 │ firestore.rules                         │
 *  └────────────────────────────────┴─────────────────────────────────────────┘
 */
/**
 * HOW TO EXTEND — TO ADD A SETTING: add it here with a comment, `import { X } from '../config.js'` where needed.
 */

/* ---------------------------------------------------------------- BRAND */
export const BRAND = {
  /** Shown in the browser tab: "<page> · <appName>" */
  appName: 'EUB-CSE',
  /** Letters inside the little logo square (keep it ≤ 4 characters). */
  logo: 'EUB',
  /** Footer line: © <year> <copyright> · Developed by <developer> */
  copyright: 'EUB-CSE',
  developer: 'J4H1N',
  /** Clicking the developer name opens a web search for this text (works in any browser). */
  developerSearch: 'musfiqur jahin',
};

/* --------------------------------------------------------------- BANNER */
/**
 * The default cover banner every profile gets until its owner uploads
 * their own cover photo. Artwork lives in src/components/banner.js.
 */
export const BANNER = {
  title: 'EUB-CSE', // big wordmark in the middle
  subtitle: 'COMPUTER SCIENCE & ENGINEERING', // small caps line under it
};

/* ---------------------------------------------------------------- FILES */
/**
 * Dedicated file section (/files). Files are cut into small pieces
 * ("chunks") and stored in Firestore, so it works on the free plan and no
 * extra Firebase product has to be switched on.
 */
export const FILES = {
  /**
   * Largest file a user may upload, in bytes.
   *  - `Infinity`  → no limit imposed by the app (default, as requested)
   *  - 50 * 1024 * 1024 → example: 50 MB cap
   * (Your Firebase plan's free quota still applies: ~1 GiB stored, 20k writes/day.)
   */
  maxFileBytes: Infinity,
  /** Size of one stored piece. Must stay below Firestore's 1 MiB document limit. */
  chunkBytes: 900 * 1000,
  /** How many pieces are uploaded / downloaded at the same time. */
  concurrency: 3,
  /** Downloaded files kept in memory so re-opening a preview is instant. */
  cacheItems: 6,
};

/* ---------------------------------------------------------------- NOTES */
export const NOTES = {
  /**
   * A note body is split into several Firestore documents of this many
   * characters each — that is why notes have NO size limit any more.
   * 250 000 chars is the safe maximum (worst case 3 bytes/char < 1 MiB).
   */
  partChars: 250 * 1000,
  /** Safety net: a batch can hold 500 writes → 480 parts ≈ 120 M characters. */
  maxParts: 480,
  titleMax: 200,
};

/* ------------------------------------------------------------- USERNAME */
export const USERNAME = {
  pattern: /^[a-z0-9_]{3,20}$/,
  /** These can never be claimed because they are real pages of the app. */
  reserved: ['admin', 'api', 'new', 'edit', 'login', 'profile', 'dashboard', 'files', 'vite', 'fs', 'id', 'null', 'undefined'],
};

/* --------------------------------------------------------------- IMAGES */
/** Pictures pasted/uploaded into notes are shrunk to this before saving. */
export const IMAGES = {
  noteMaxDim: 1280, // longest side in px
  noteTargetBytes: 220 * 1024,
};

/* --------------------------------------------------------------- VERIFY */
/** Blue verified-student badge (page /verifying, reviewed in the Admin app). */
export const VERIFY = {
  /** Batch is written "CSE-<number>", e.g. CSE-31. */
  prefix: 'CSE-',
  batchPattern: /^[0-9]{1,3}$/,
  /** Each ID photo must stay below this many data-URL characters (Firestore doc limit is 1 MiB for both photos). */
  maxImageChars: 425000,
};

/* ------------------------------------------------------------ SECURITY */
/**
 * Firebase App Check with reCAPTCHA v3 — proves requests come from YOUR website, not from a copy of it or a bot.
 * Paste the reCAPTCHA v3 SITE key here (public key, safe to commit). Empty = App Check is off.
 * Steps: SECURITY.md → "App Check".
 */
export const SECURITY = {
  recaptchaSiteKey: '6LemUT4uAAAAANS756L1s1iYi0DR7zP_TPz6tWDW',
};
