/**
 * ============================================================================
 *  verification.js — student verification (blue badge) — client side
 * ============================================================================
 *  Firestore layout
 *    verifications/{uid}              small record: name, batch, email, status, dates, admin note
 *    verifications/{uid}/docs/idcard  { front, back }  ID-card photos (data-URLs) — private
 *    users/{uid}.verified             { batch, since }  public badge data — ONLY an admin can write it
 *
 *  status:  pending → approved | rejected      approved → revoked (admin can remove any time)
 *  The owner can read their own record, an admin can read/write everything,
 *  nobody else can read anything (see firestore.rules).
 *  Photos live in a separate document so admin lists stay light and fast.
 */
/**
 * HOW TO EXTEND — To ask for one more detail: add it to submitVerification() + firestore.rules (verifications → validVerif + the hasOnly lists).
 */
import { doc, getDoc, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase.js';
import { compressImage } from './image.js';
import { VERIFY } from '../config.js';

export const batchLabel = (n) => `${VERIFY.prefix}${n}`;

export function listenVerification(uid, cb, onError) {
  return onSnapshot(doc(db, 'verifications', uid), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), onError);
}

/** The owner's own ID photos (used to show thumbnails while a request is pending). */
export async function getMyIdImages(uid) {
  try {
    const s = await getDoc(doc(db, 'verifications', uid, 'docs', 'idcard'));
    return s.exists() ? s.data() : null;
  } catch {
    return null;
  }
}

/** Shrink an ID photo so that it fits in a Firestore document (≈ 300 KB, still readable). */
export async function prepareIdPhoto(file) {
  let out = await compressImage(file, { targetBytes: 300 * 1024, maxDim: 1500 });
  if (out.length > VERIFY.maxImageChars) out = await compressImage(file, { targetBytes: 200 * 1024, maxDim: 1100 });
  if (out.length > VERIFY.maxImageChars) throw new Error('That photo is too detailed. Try a smaller picture.');
  return out;
}

/** Create or re-submit a request (record + photos in one atomic batch). */
export async function submitVerification({ user, profile, existing, name, batchNo, front, back }) {
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'verifications', user.uid),
    {
      uid: user.uid,
      name: name.trim().slice(0, 80),
      batch: batchLabel(batchNo),
      email: (user.email || '').slice(0, 160),
      username: profile?.username || null,
      status: 'pending',
      submittedAt: serverTimestamp(),
      attempts: (existing?.attempts || 0) + 1,
    },
    { merge: true }
  );
  batch.set(doc(db, 'verifications', user.uid, 'docs', 'idcard'), { front, back, updatedAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (e) {
    if (e.code === 'permission-denied') throw new Error('Permission denied. Deploy the new rules first:  firebase deploy --only firestore:rules');
    throw e;
  }
}
