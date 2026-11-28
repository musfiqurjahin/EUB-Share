/**
 * ============================================================================
 *  files.js — the dedicated FILE section (upload · list · download · delete)
 * ============================================================================
 *  How a file is stored (Firestore only — nothing else to enable):
 *
 *      files/{fileId}                    metadata: name, size, type, visibility, chunks, ready
 *      files/{fileId}/chunks/0,1,2 …     the real bytes, cut into ~900 KB pieces
 *
 *  Upload   1. create the metadata doc with ready:false (hidden from everyone else)
 *           2. upload the pieces, a few at a time (progress is reported)
 *           3. flip ready:true  → the file now shows up (publicly if visibility = public)
 *           If anything fails or is cancelled, the half-uploaded file is cleaned up.
 *
 *  Because the file is cut into pieces there is NO per-file size limit in the
 *  code (see FILES.maxFileBytes in src/config.js if you ever want one).
 */
/**
 * HOW TO EXTEND — TO CHANGE CHUNK SIZE / LIMITS: src/config.js (FILES). TO ADD A FILE TYPE ICON: TYPES table above.
 */
import {
  collection, doc, getDoc, setDoc, updateDoc, onSnapshot, query, where, writeBatch, serverTimestamp, Bytes,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { FILES } from '../config.js';
import { newNoteId } from './db.js';

/* ========================================================================== */
/*  File types: icon + colour + whether we can preview it                      */
/* ========================================================================== */

/** extension → [icon name, css colour class, preview kind]  (preview kinds: image | pdf | video | audio | text | null) */
const TYPES = {
  png: ['fileimage', 'c-img', 'image'], jpg: ['fileimage', 'c-img', 'image'], jpeg: ['fileimage', 'c-img', 'image'],
  gif: ['fileimage', 'c-img', 'image'], webp: ['fileimage', 'c-img', 'image'], svg: ['fileimage', 'c-img', 'image'],
  avif: ['fileimage', 'c-img', 'image'], bmp: ['fileimage', 'c-img', 'image'],
  pdf: ['file', 'c-pdf', 'pdf'],
  doc: ['file', 'c-doc', null], docx: ['file', 'c-doc', null], odt: ['file', 'c-doc', null], rtf: ['file', 'c-doc', null],
  txt: ['file', 'c-txt', 'text'], md: ['file', 'c-txt', 'text'], log: ['file', 'c-txt', 'text'], csv: ['filesheet', 'c-xls', 'text'],
  json: ['filecode', 'c-code', 'text'],
  xls: ['filesheet', 'c-xls', null], xlsx: ['filesheet', 'c-xls', null], ods: ['filesheet', 'c-xls', null],
  ppt: ['fileslides', 'c-ppt', null], pptx: ['fileslides', 'c-ppt', null], odp: ['fileslides', 'c-ppt', null],
  zip: ['filearchive', 'c-zip', null], rar: ['filearchive', 'c-zip', null], '7z': ['filearchive', 'c-zip', null],
  tar: ['filearchive', 'c-zip', null], gz: ['filearchive', 'c-zip', null],
  mp3: ['fileaudio', 'c-aud', 'audio'], wav: ['fileaudio', 'c-aud', 'audio'], ogg: ['fileaudio', 'c-aud', 'audio'],
  m4a: ['fileaudio', 'c-aud', 'audio'], flac: ['fileaudio', 'c-aud', 'audio'],
  mp4: ['filevideo', 'c-vid', 'video'], webm: ['filevideo', 'c-vid', 'video'], mov: ['filevideo', 'c-vid', 'video'],
  mkv: ['filevideo', 'c-vid', null], avi: ['filevideo', 'c-vid', null],
  js: ['filecode', 'c-code', 'text'], ts: ['filecode', 'c-code', 'text'], py: ['filecode', 'c-code', 'text'],
  java: ['filecode', 'c-code', 'text'], c: ['filecode', 'c-code', 'text'], cpp: ['filecode', 'c-code', 'text'],
  h: ['filecode', 'c-code', 'text'], css: ['filecode', 'c-code', 'text'], sql: ['filecode', 'c-code', 'text'],
  html: ['filecode', 'c-code', null], // never rendered (safety) → download only
};

export const extOf = (name = '') => (name.includes('.') ? name.split('.').pop().toLowerCase() : '');

/** { icon, cls, preview, ext } for a file record. */
export function typeInfo(file) {
  const ext = extOf(file.name);
  const known = TYPES[ext];
  if (known) return { icon: known[0], cls: known[1], preview: known[2], ext };
  // unknown extension → guess from the MIME type
  const t = file.type || '';
  if (t.startsWith('image/')) return { icon: 'fileimage', cls: 'c-img', preview: 'image', ext };
  if (t.startsWith('video/')) return { icon: 'filevideo', cls: 'c-vid', preview: 'video', ext };
  if (t.startsWith('audio/')) return { icon: 'fileaudio', cls: 'c-aud', preview: 'audio', ext };
  return { icon: 'anyfile', cls: 'c-any', preview: null, ext };
}

/* ========================================================================== */
/*  Reading lists                                                              */
/* ========================================================================== */

const toFile = (d) => ({ id: d.id, ...d.data() });
const newestFirst = (a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now());

/** Realtime list of MY files (including half-finished uploads, flagged ready:false). */
export function listenMyFiles(uid, cb, onError) {
  return onSnapshot(
    query(collection(db, 'files'), where('uid', '==', uid)),
    (snap) => cb(snap.docs.map(toFile).sort(newestFirst)),
    onError
  );
}

/** Realtime list of someone's PUBLIC, finished files (shown on the public link). */
export function listenPublicFiles(uid, cb, onError) {
  return onSnapshot(
    query(collection(db, 'files'), where('uid', '==', uid), where('visibility', '==', 'public'), where('ready', '==', true)),
    (snap) => cb(snap.docs.map(toFile).sort(newestFirst)),
    onError
  );
}

/* ========================================================================== */
/*  Upload                                                                     */
/* ========================================================================== */

/** Run `worker(i)` for i = 0…count-1 with at most `limit` running at once. */
async function pool(count, limit, worker, signal) {
  let next = 0;
  const run = async () => {
    while (next < count) {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      await worker(next++);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, count) }, run));
}

/** Delete a file's pieces + its metadata (pieces first, so the rules can still see the owner). */
export async function deleteFile(file) {
  for (let from = 0; from < file.chunks; from += 400) {
    const batch = writeBatch(db);
    for (let k = from; k < Math.min(file.chunks, from + 400); k++) batch.delete(doc(db, 'files', file.id, 'chunks', String(k)));
    await batch.commit();
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, 'files', file.id));
  await batch.commit();
}

/**
 * Upload one File object.
 *   onProgress(0…1)   called while uploading
 *   signal            an AbortSignal to cancel
 * Resolves with the finished file record.
 */
export async function uploadFile(file, { uid, visibility = 'public', onProgress, signal } = {}) {
  if (file.size > FILES.maxFileBytes) throw new Error('This file is larger than the allowed size.');
  const id = newNoteId() + newNoteId().slice(0, 4); // 12 random chars
  const chunks = Math.ceil(file.size / FILES.chunkBytes);
  const meta = {
    uid, name: file.name.slice(0, 255), size: file.size, type: (file.type || '').slice(0, 150),
    visibility, chunks, ready: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'files', id), meta);
  const record = { id, ...meta };

  let done = 0;
  try {
    await pool(chunks, FILES.concurrency, async (k) => {
      const bytes = new Uint8Array(await file.slice(k * FILES.chunkBytes, (k + 1) * FILES.chunkBytes).arrayBuffer());
      await setDoc(doc(db, 'files', id, 'chunks', String(k)), { data: Bytes.fromUint8Array(bytes) });
      done++;
      onProgress?.(done / chunks);
    }, signal);
    await updateDoc(doc(db, 'files', id), { ready: true, updatedAt: serverTimestamp() });
  } catch (e) {
    deleteFile(record).catch(() => {}); // best-effort clean-up of the half-uploaded file
    throw e;
  }
  onProgress?.(1);
  return { ...record, ready: true };
}

export const setFileVisibility = (id, visibility) => updateDoc(doc(db, 'files', id), { visibility, updatedAt: serverTimestamp() });

/* ========================================================================== */
/*  Download / preview                                                         */
/* ========================================================================== */

// small in-memory cache so opening a preview and then downloading does not read everything twice
const cache = new Map();

/** Fetch every piece and glue them into one Blob. */
export async function fetchFileBlob(file, onProgress) {
  const hit = cache.get(file.id);
  if (hit) return hit;
  const parts = new Array(file.chunks);
  let done = 0;
  await pool(file.chunks, FILES.concurrency + 1, async (k) => {
    const snap = await getDoc(doc(db, 'files', file.id, 'chunks', String(k)));
    if (!snap.exists()) throw new Error('A piece of this file is missing.');
    parts[k] = snap.data().data.toUint8Array();
    onProgress?.(++done / file.chunks);
  });
  const blob = new Blob(parts, { type: file.type || 'application/octet-stream' });
  cache.set(file.id, blob);
  while (cache.size > FILES.cacheItems) cache.delete(cache.keys().next().value); // drop the oldest
  return blob;
}
