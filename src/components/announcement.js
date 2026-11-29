/**
 * announcement.js — dismissible banner under the top bar (text comes from the admin app).
 * announcementBar(slot) fills the given element; it stays empty when there is no announcement.
 */
import { h } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { getAnnouncement } from '../lib/announcement.js';

const hash = (s) => [...s].reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0).toString(36);

export async function announcementBar(slot) {
  const a = await getAnnouncement();
  if (!a || !slot.isConnected) return;
  const key = 'eub-ann-' + hash(a.text);
  try { if (sessionStorage.getItem(key)) return; } catch {}
  const type = ['info', 'warning', 'success'].includes(a.type) ? a.type : 'info';
  slot.replaceChildren(
    h('div.announce.' + type, { role: 'status' },
      icon(type === 'warning' ? 'alert' : type === 'success' ? 'check' : 'zap', 16),
      h('span', null, a.text),
      h('button', { type: 'button', 'aria-label': 'Dismiss', onclick: () => { try { sessionStorage.setItem(key, '1'); } catch {} slot.replaceChildren(); } }, icon('x', 14)))
  );
}
