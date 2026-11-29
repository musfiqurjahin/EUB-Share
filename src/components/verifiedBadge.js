/**
 * ============================================================================
 *  verifiedBadge.js — the blue "verified student" tick (like Facebook)
 * ============================================================================
 *  verifiedBadge(profile, { size })  → a small blue tick button, or null when the
 *  profile is not verified. Put it right after a person's name.
 *
 *  Hover (mouse) or click/tap opens a card:
 *     "This account is verified and is an authentic student of EUB-CSE."
 *     Batch: CSE-31      Verified since: <date>
 *
 *  Data comes from users/{uid}.verified = { batch, since }  — only an admin can
 *  write that field (see firestore.rules), so nobody can fake it.
 */
/**
 * HOW TO EXTEND — To change the wording: edit TEXT below. To change colour: BLUE. To show the badge somewhere new:
 * import { verifiedBadge } and append verifiedBadge(profile) next to the name.
 */
import { h } from '../lib/ui.js';
import { BRAND } from '../config.js';

const BLUE = '#1d9bf0';
const TEXT = `This account is verified and is an authentic student of ${BRAND.appName}.`;

/** Raw SVG markup: scalloped blue seal + white check. */
export const badgeSvg = (size = 18) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <path fill="${BLUE}" d="M12.00 1.45 L12.41 1.52 L12.81 1.71 L13.18 2.01 L13.52 2.40 L13.82 2.83 L14.10 3.27 L14.35 3.68 L14.59 4.03 L14.84 4.30 L15.12 4.47 L15.44 4.55 L15.80 4.53 L16.22 4.46 L16.69 4.34 L17.19 4.23 L17.71 4.14 L18.23 4.10 L18.70 4.15 L19.12 4.30 L19.46 4.54 L19.70 4.88 L19.85 5.30 L19.90 5.77 L19.86 6.29 L19.77 6.81 L19.66 7.31 L19.54 7.78 L19.47 8.20 L19.45 8.56 L19.53 8.88 L19.70 9.16 L19.97 9.41 L20.32 9.65 L20.73 9.90 L21.17 10.18 L21.60 10.48 L21.99 10.82 L22.29 11.19 L22.48 11.59 L22.55 12.00 L22.48 12.41 L22.29 12.81 L21.99 13.18 L21.60 13.52 L21.17 13.82 L20.73 14.10 L20.32 14.35 L19.97 14.59 L19.70 14.84 L19.53 15.12 L19.45 15.44 L19.47 15.80 L19.54 16.22 L19.66 16.69 L19.77 17.19 L19.86 17.71 L19.90 18.23 L19.85 18.70 L19.70 19.12 L19.46 19.46 L19.12 19.70 L18.70 19.85 L18.23 19.90 L17.71 19.86 L17.19 19.77 L16.69 19.66 L16.22 19.54 L15.80 19.47 L15.44 19.45 L15.12 19.53 L14.84 19.70 L14.59 19.97 L14.35 20.32 L14.10 20.73 L13.82 21.17 L13.52 21.60 L13.18 21.99 L12.81 22.29 L12.41 22.48 L12.00 22.55 L11.59 22.48 L11.19 22.29 L10.82 21.99 L10.48 21.60 L10.18 21.17 L9.90 20.73 L9.65 20.32 L9.41 19.97 L9.16 19.70 L8.88 19.53 L8.56 19.45 L8.20 19.47 L7.78 19.54 L7.31 19.66 L6.81 19.77 L6.29 19.86 L5.77 19.90 L5.30 19.85 L4.88 19.70 L4.54 19.46 L4.30 19.12 L4.15 18.70 L4.10 18.23 L4.14 17.71 L4.23 17.19 L4.34 16.69 L4.46 16.22 L4.53 15.80 L4.55 15.44 L4.47 15.12 L4.30 14.84 L4.03 14.59 L3.68 14.35 L3.27 14.10 L2.83 13.82 L2.40 13.52 L2.01 13.18 L1.71 12.81 L1.52 12.41 L1.45 12.00 L1.52 11.59 L1.71 11.19 L2.01 10.82 L2.40 10.48 L2.83 10.18 L3.27 9.90 L3.68 9.65 L4.03 9.41 L4.30 9.16 L4.47 8.88 L4.55 8.56 L4.53 8.20 L4.46 7.78 L4.34 7.31 L4.23 6.81 L4.14 6.29 L4.10 5.77 L4.15 5.30 L4.30 4.88 L4.54 4.54 L4.88 4.30 L5.30 4.15 L5.77 4.10 L6.29 4.14 L6.81 4.23 L7.31 4.34 L7.78 4.46 L8.20 4.53 L8.56 4.55 L8.88 4.47 L9.16 4.30 L9.41 4.03 L9.65 3.68 L9.90 3.27 L10.18 2.83 L10.48 2.40 L10.82 2.01 L11.19 1.71 L11.59 1.52Z"/>
    <path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M7.9 12.2l2.9 2.9 5.4-5.8"/>
  </svg>`;

const toDate = (v) => (v?.toDate ? v.toDate() : v instanceof Date ? v : v ? new Date(v) : null);
const fmtDate = (d) => (d && !isNaN(d) ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '—');

let openPop = null; // only one card at a time

function closeOpen() {
  if (openPop) openPop.close();
}

export function verifiedBadge(profile, { size = 18 } = {}) {
  const v = profile?.verified;
  if (!v) return null;

  const btn = h('button.vbadge', { type: 'button', 'aria-label': 'Verified student — tap for details', 'aria-haspopup': 'dialog', html: badgeSvg(size) });
  let pop = null;
  let pinned = false;
  let timer = 0;

  const place = () => {
    if (!pop) return;
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth, ph = pop.offsetHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    let top = r.bottom + 10;
    if (top + ph > innerHeight - 8 && r.top - ph - 10 > 8) top = r.top - ph - 10; // flip above
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.style.setProperty('--arrow', Math.round(r.left + r.width / 2 - left) + 'px');
  };

  const close = () => {
    clearTimeout(timer);
    pinned = false;
    if (!pop) return;
    const p = pop;
    pop = null;
    p.classList.remove('show');
    setTimeout(() => p.remove(), 160);
    document.removeEventListener('pointerdown', onDoc, true);
    document.removeEventListener('keydown', onKey, true);
    removeEventListener('scroll', onScroll, true);
    removeEventListener('resize', place);
    if (openPop?.close === close) openPop = null;
  };
  const onDoc = (e) => { if (!pop?.contains(e.target) && !btn.contains(e.target)) close(); };
  const onKey = (e) => { if (e.key === 'Escape') { close(); btn.focus(); } };
  const onScroll = () => place();

  const open = () => {
    clearTimeout(timer);
    if (pop) return;
    closeOpen();
    pop = h('div.vpop', { role: 'dialog', 'aria-label': 'Verified account' },
      h('div.vpop-head', h('span.vpop-seal', { html: badgeSvg(34) }), h('div', h('strong', null, 'Verified account'), h('small', null, `${BRAND.appName} student`))),
      h('p.vpop-text', null, TEXT),
      h('dl.vpop-facts',
        h('div', h('dt', null, 'Batch'), h('dd', null, v.batch || '—')),
        h('div', h('dt', null, 'Verified since'), h('dd', null, fmtDate(toDate(v.since))))));
    pop.addEventListener('pointerenter', () => clearTimeout(timer));
    pop.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pinned) schedule(); });
    document.body.append(pop);
    place();
    requestAnimationFrame(() => pop?.classList.add('show'));
    document.addEventListener('pointerdown', onDoc, true);
    document.addEventListener('keydown', onKey, true);
    addEventListener('scroll', onScroll, true);
    addEventListener('resize', place);
    openPop = { close };
  };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(close, 220); };

  btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(open, 90); } });
  btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pinned) { clearTimeout(timer); timer = setTimeout(close, 220); } });
  btn.addEventListener('focus', () => { if (!btn.matches(':hover')) open(); });
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (pop && pinned) return close();
    open();
    pinned = true; // a click keeps the card open until you click elsewhere
  });
  return btn;
}
