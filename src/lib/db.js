/**
 * ============================================================================
 *  db.js — everything that talks to Firestore about users and notes
 *  (files live in files.js)
 * ============================================================================
 *  Collections
 *    users/{uid}                      public profile (never contains the email)
 *    usernames/{name}                 { uid }  → makes usernames unique
 *    notes/{noteId}                   note metadata: title, excerpt, visibility
 *    notes/{noteId}/parts/body        first piece of the note's HTML (+ `n` = number of pieces)
 *    notes/{noteId}/parts/body_1 …    further pieces (only for very long notes)
 *
 *  Security is enforced by firestore.rules — this file is only the "client".
 */
/**
 * HOW TO EXTEND — TO ADD A USER FIELD: 1) add it in ensureProfile + saveProfile here  2) allow it in firestore.rules (users → hasOnly lists)
 * 3) edit it in pages/profile.js. TO ADD A NOTE FIELD: saveNote() meta + rules (notes → keys().hasOnly).
 */
import {
  collection, doc, getDoc, setDoc, updateDoc, onSnapshot, query, where, runTransaction, writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { NOTES, USERNAME } from '../config.js';

export const USERNAME_RE = USERNAME.pattern;
export const RESERVED = USERNAME.reserved;

/** "@Jahin " → "jahin" */
export const normalizeUsername = (s = '') => s.trim().replace(/^@/, '').toLowerCase();

/* ========================================================================== */
/*  USERS                                                                     */
/* ========================================================================== */

export async function getProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

/** Create the profile document the first time someone logs in. */
export async function ensureProfile(user, nameOverride) {
  const existing = await getProfile(user.uid);
  if (existing) return existing;
  const data = {
    username: null, // chosen on the Profile page
    displayName: (nameOverride || user.displayName || user.email?.split('@')[0] || 'New user').slice(0, 60),
    bio: '',
    photoURL: user.photoURL || '',
    coverURL: '', // empty → the default EUB-CSE banner is shown
    links: [],
    isPublic: true, // false → profile + notes + files show "not found" to visitors
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'users', user.uid), data);
  return { uid: user.uid, ...data };
}

/** Returns null when the user does not exist OR the account is private (rules deny the read). */
export async function getProfileByUsername(username) {
  const name = normalizeUsername(username);
  if (!USERNAME_RE.test(name)) return null;
  const u = await getDoc(doc(db, 'usernames', name));
  if (!u.exists()) return null;
  try {
    return await getProfile(u.data().uid);
  } catch (e) {
    if (e.code === 'permission-denied') return null; // private account
    throw e;
  }
}

export async function isUsernameAvailable(name, myUid) {
  name = normalizeUsername(name);
  if (!USERNAME_RE.test(name) || RESERVED.includes(name)) return false;
  const snap = await getDoc(doc(db, 'usernames', name));
  return !snap.exists() || snap.data().uid === myUid;
}

/** Atomically claim a username (and release the old one). */
export async function claimUsername(uid, next, prev) {
  next = normalizeUsername(next);
  if (!USERNAME_RE.test(next)) throw new Error('Use 3–20 characters: a–z, 0–9 and underscore.');
  if (RESERVED.includes(next)) throw new Error('That username is reserved.');
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'usernames', next);
    const snap = await tx.get(ref);
    if (snap.exists() && snap.data().uid !== uid) throw new Error('That username is already taken.');
    if (!snap.exists()) tx.set(ref, { uid, createdAt: serverTimestamp() });
    if (prev && prev !== next) tx.delete(doc(db, 'usernames', prev));
    tx.update(doc(db, 'users', uid), { username: next, updatedAt: serverTimestamp() });
  });
  return next;
}

/** Save everything on the Profile page except the username. */
export async function saveProfile(uid, { displayName, bio, photoURL, coverURL, links, isPublic }) {
  const data = {
    displayName: displayName.slice(0, 60),
    bio: bio.slice(0, 500),
    photoURL: photoURL || '',
    coverURL: coverURL || '',
    links,
    updatedAt: serverTimestamp(),
  };
  if (typeof isPublic === 'boolean') data.isPublic = isPublic;
  try {
    await updateDoc(doc(db, 'users', uid), data);
  } catch (e) {
    if (e.code === 'permission-denied') {
      throw new Error('Permission denied. Deploy the updated rules first:  firebase deploy --only firestore:rules');
    }
    throw e;
  }
}

/* ========================================================================== */
/*  NOTES                                                                     */
/* ========================================================================== */

/** Random 8-character id, e.g. "k3x9a0qz". */
export function newNoteId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

// newest POSTED first. createdAt never changes when a note is edited; updatedAt is only a fallback for very old notes.
const postedMs = (n) => (n.createdAt ?? n.updatedAt)?.toMillis?.() ?? Date.now();
const byPosted = (a, b) => postedMs(b) - postedMs(a);
const toNote = (d) => ({ id: d.id, ...d.data() });

/** Realtime list of the signed-in user's notes (metadata only, newest posted first). */
export function listenMyNotes(uid, cb, onError) {
  return onSnapshot(
    query(collection(db, 'notes'), where('uid', '==', uid)),
    (snap) => cb(snap.docs.map(toNote).sort(byPosted)),
    onError
  );
}

/** Realtime list of someone's PUBLIC notes (what visitors see). */
export function listenPublicNotes(uid, cb, onError) {
  return onSnapshot(
    query(collection(db, 'notes'), where('uid', '==', uid), where('visibility', '==', 'public')),
    (snap) => cb(snap.docs.map(toNote).sort(byPosted)),
    onError
  );
}

/* ---- note body pieces --------------------------------------------------- */

/** "body", "body_1", "body_2" … */
const partId = (k) => (k === 0 ? 'body' : `body_${k}`);

/**
 * Cut HTML into pieces of at most NOTES.partChars characters.
 * Never cuts between the two halves of an emoji (surrogate pair).
 */
function splitHtml(html) {
  const out = [];
  for (let i = 0; i < html.length; ) {
    let end = Math.min(html.length, i + NOTES.partChars);
    const c = html.charCodeAt(end - 1);
    if (end < html.length && c >= 0xd800 && c <= 0xdbff) end--; // would split an emoji
    out.push(html.slice(i, end));
    i = end;
  }
  return out.length ? out : [''];
}

/** Load metadata + the complete body. Returns null when missing / not allowed. */
export async function getNote(id) {
  try {
    const [meta, body] = await Promise.all([getDoc(doc(db, 'notes', id)), getDoc(doc(db, 'notes', id, 'parts', 'body'))]);
    if (!meta.exists() || !body.exists()) return null;
    const first = body.data();
    const count = first.n || 1; // old notes have no `n` → exactly one piece
    const rest = await Promise.all(Array.from({ length: count - 1 }, (_, k) => getDoc(doc(db, 'notes', id, 'parts', partId(k + 1)))));
    const html = first.html + rest.map((d) => d.data()?.html ?? '').join('');
    return { ...toNote(meta), html, parts: count };
  } catch (e) {
    if (e.code === 'permission-denied') return null;
    throw e;
  }
}

/** Plain-text version of HTML (used for the dashboard excerpt). */
const textOf = (html) => {
  const d = new DOMParser().parseFromString(html.replace(/<\/(p|h[1-6]|li|div|blockquote)>/gi, ' '), 'text/html');
  return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
};

/**
 * Create or update a note: metadata + all body pieces in ONE atomic batch.
 * `prevParts` = how many pieces the saved note had (so extra ones can be removed).
 */
export async function saveNote({ id, uid, title, html, visibility, isNew, prevParts = 1 }) {
  const pieces = splitHtml(html);
  if (pieces.length > NOTES.maxParts) throw new Error('This note is far too large to save.');

  const meta = {
    uid,
    title: (title.trim() || 'Untitled note').slice(0, NOTES.titleMax),
    excerpt: textOf(html).slice(0, 220),
    visibility,
    parts: pieces.length, // lets the Admin app delete every piece of a note
    updatedAt: serverTimestamp(),
  };
  const batch = writeBatch(db);
  const ref = doc(db, 'notes', id);
  if (isNew) batch.set(ref, { ...meta, createdAt: serverTimestamp() });
  else batch.update(ref, meta);

  pieces.forEach((part, k) => {
    // only the first piece stores `n` (the total number of pieces)
    const data = k === 0 ? { html: part, n: pieces.length, updatedAt: serverTimestamp() } : { html: part, updatedAt: serverTimestamp() };
    batch.set(doc(db, 'notes', id, 'parts', partId(k)), data);
  });
  // the note got shorter → delete the pieces that are no longer used
  for (let k = pieces.length; k < prevParts; k++) batch.delete(doc(db, 'notes', id, 'parts', partId(k)));
  await batch.commit();
}

export async function setVisibility(id, visibility) {
  await updateDoc(doc(db, 'notes', id), { visibility });
}

/** Delete a note together with all its body pieces. */
export async function deleteNote(id) {
  const body = await getDoc(doc(db, 'notes', id, 'parts', 'body'));
  const count = body.exists() ? body.data().n || 1 : 1;
  const batch = writeBatch(db);
  for (let k = 0; k < count; k++) batch.delete(doc(db, 'notes', id, 'parts', partId(k)));
  batch.delete(doc(db, 'notes', id));
  await batch.commit();
}
