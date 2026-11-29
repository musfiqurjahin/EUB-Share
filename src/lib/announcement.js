/**
 * ============================================================================
 *  announcement.js — site-wide message set from the admin app
 * ============================================================================
 *  settings/announcement = { active, text, type: info|warning|success, updatedAt }
 *  Read by everyone (once per visit, cached), written only by admins.
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase.js';

let cache; // undefined = not loaded yet

export async function getAnnouncement() {
  if (cache !== undefined) return cache;
  try {
    const s = await getDoc(doc(db, 'settings', 'announcement'));
    const d = s.exists() ? s.data() : null;
    cache = d && d.active && typeof d.text === 'string' && d.text.trim() ? d : null;
  } catch {
    cache = null;
  }
  return cache;
}
