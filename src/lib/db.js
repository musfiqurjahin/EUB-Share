import {
  collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, runTransaction, writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase.js';

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const RESERVED = ['admin', 'api', 'new', 'edit', 'login', 'profile', 'dashboard', 'vite', 'fs', 'id', 'null', 'undefined'];
export const MAX_DOC_BYTES = 990000; // Firestore documents are limited to 1 MiB

export const normalizeUsername = (s = '') => s.trim().replace(/^@/, '').toLowerCase();

/* ------------------------------------------------------------------ users */

export async function getProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

/** Create the profile document on first login. */
export async function ensureProfile(user, nameOverride) {
  const existing = await getProfile(user.uid);
  if (existing) return existing;
  const data = {
    username: null,
    displayName: (nameOverride || user.displayName || user.email?.split('@')[0] || 'New user').slice(0, 60),
    bio: '',
    photoURL: user.photoURL || '',
    coverURL: '',
    links: [],
    isPublic: true,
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
    if (e.code === 'permission-denied') return null;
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

/* ------------------------------------------------------------------ notes */

export function newNoteId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

const byUpdated = (a, b) => (b.updatedAt?.toMillis?.() ?? Date.now()) - (a.updatedAt?.toMillis?.() ?? Date.now());
const toNote = (d) => ({ id: d.id, ...d.data() });

/** Realtime list of the signed-in user's notes (metadata only). */
export function listenMyNotes(uid, cb, onError) {
  return onSnapshot(
    query(collection(db, 'notes'), where('uid', '==', uid)),
    (snap) => cb(snap.docs.map(toNote).sort(byUpdated)),
    onError
  );
}

/** Realtime list of someone's public notes — updates live on the lab computer. */
export function listenPublicNotes(uid, cb, onError) {
  return onSnapshot(
    query(collection(db, 'notes'), where('uid', '==', uid), where('visibility', '==', 'public')),
    (snap) => cb(snap.docs.map(toNote).sort(byUpdated)),
    onError
  );
}

export async function getNoteMeta(id) {
  const snap = await getDoc(doc(db, 'notes', id));
  return snap.exists() ? toNote(snap) : null;
}

/** Load metadata + full body. Returns null when missing / not allowed. */
export async function getNote(id) {
  try {
    const [meta, body] = await Promise.all([getDoc(doc(db, 'notes', id)), getDoc(doc(db, 'notes', id, 'parts', 'body'))]);
    if (!meta.exists() || !body.exists()) return null;
    return { ...toNote(meta), html: body.data().html };
  } catch (e) {
    if (e.code === 'permission-denied') return null;
    throw e;
  }
}

const textOf = (html) => {
  const d = new DOMParser().parseFromString(html.replace(/<\/(p|h[1-6]|li|div|blockquote)>/gi, ' '), 'text/html');
  return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
};

/** Create or update a note (metadata + body in one atomic batch). */
export async function saveNote({ id, uid, title, html, visibility, isNew }) {
  const bytes = new TextEncoder().encode(html).length;
  if (bytes > MAX_DOC_BYTES) {
    throw new Error(`This note is ${(bytes / 1024).toFixed(0)} KB — the limit is ~960 KB. Remove or shrink some images.`);
  }
  const meta = {
    uid,
    title: (title.trim() || 'Untitled note').slice(0, 200),
    excerpt: textOf(html).slice(0, 220),
    visibility,
    updatedAt: serverTimestamp(),
  };
  const batch = writeBatch(db);
  const ref = doc(db, 'notes', id);
  if (isNew) batch.set(ref, { ...meta, createdAt: serverTimestamp() });
  else batch.update(ref, meta);
  batch.set(doc(db, 'notes', id, 'parts', 'body'), { html, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function setVisibility(id, visibility) {
  await updateDoc(doc(db, 'notes', id), { visibility });
}

export async function deleteNote(id) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'notes', id, 'parts', 'body'));
  batch.delete(doc(db, 'notes', id));
  await batch.commit();
}
