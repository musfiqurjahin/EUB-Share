/**
 * ============================================================================
 *  uploadTray.js — floating upload progress (bottom corner)
 * ============================================================================
 *  The tray is FIXED on screen and lives outside the page, so:
 *    • starting an upload never moves or reflows the page (no more "shaking")
 *    • uploads keep running, and stay visible, if you open another page
 *    • closing the tab mid-upload shows the browser's "leave site?" warning
 *
 *  enqueueUploads(fileList, { uid, visibility })   → files upload one after another
 */
/**
 * HOW TO EXTEND — One shared tray + one upload chain for the whole app; call enqueueUploads() from any page.
 */
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { uploadFile } from './files.js';

let tray = null;
let chain = Promise.resolve();
let active = 0;

const guard = (e) => { if (active) { e.preventDefault(); e.returnValue = ''; } };
window.addEventListener('beforeunload', guard);

function getTray() {
  if (!tray) {
    tray = h('div.upload-tray', { 'aria-live': 'polite' });
    document.body.append(tray);
  }
  return tray;
}

export function enqueueUploads(fileList, opts) {
  for (const file of [...fileList]) {
    // each row exists immediately ("waiting") so the user sees what is queued
    const bar = h('i');
    const pct = h('span.pct', null, '…');
    const ctl = new AbortController();
    const row = h('div.q-row',
      h('span.q-ic', icon('cloudup', 16)),
      h('span.q-name', { title: file.name }, file.name), pct,
      h('button.icon-btn', { type: 'button', title: 'Cancel', 'aria-label': 'Cancel upload', onclick: () => ctl.abort() }, icon('x', 15)),
      h('div.q-bar', bar));
    getTray().append(row);
    active++;
    chain = chain.then(() => run(file, row, bar, pct, ctl, opts)).finally(() => active--);
  }
}

async function run(file, row, bar, pct, ctl, { uid, visibility }) {
  if (ctl.signal.aborted) return row.remove();
  pct.textContent = '0%';
  try {
    await uploadFile(file, {
      uid, visibility, signal: ctl.signal,
      onProgress: (p) => { bar.style.width = p * 100 + '%'; pct.textContent = Math.round(p * 100) + '%'; },
    });
    row.classList.add('done');
    pct.replaceChildren(icon('check', 15));
    setTimeout(() => row.remove(), 1400);
  } catch (e) {
    if (e.name === 'AbortError') return row.remove();
    console.error(e);
    row.classList.add('error');
    pct.textContent = 'Failed';
    if (e.code === 'permission-denied') toast('Permission denied — deploy firestore.rules first.', 'error', 6000);
    setTimeout(() => row.remove(), 6000);
  }
}
