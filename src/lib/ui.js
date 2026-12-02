/**
 * ============================================================================
 *  ui.js — tiny UI toolkit shared by every page
 * ============================================================================
 *  h()            build DOM elements:  h('div.card', {onclick}, child, 'text')
 *  toast()        small pop-up message (bottom of the screen)
 *  confirmDialog  promise-based "Are you sure?" dialog
 *  promptDialog   promise-based one-field dialog (used for links)
 *  spinner()      loading indicator
 *  debounce, timeAgo, formatBytes, shareUrl, setTitle, onOutside   small helpers
 */
/**
 * HOW TO EXTEND — CONVENTION: h('tag.class#id', {attrs, onclick}, ...children). null/false children are skipped. Use fill()/reconcile()
 * (not replaceChildren/innerHTML) to update lists so rows never flicker and "null" is never printed.
 */
import { icon } from './icons.js';
import { BRAND } from '../config.js';

/** Tiny hyperscript helper: h('div.card', {onclick}, child, 'text') */
export function h(tag, attrs, ...children) {
  // Allow h('div', child, ...) — the 2nd argument is only "attrs" when it is a plain object.
  if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) {
    children.unshift(attrs);
    attrs = null;
  }
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
}

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(message, type = 'info', ms = 2600) {
  const host = document.getElementById('toasts');
  const el = h(
    `div.toast.toast-${type}`,
    { role: 'status' },
    icon(type === 'error' ? 'x' : type === 'success' ? 'check' : 'zap', 16),
    h('span', null, message)
  );
  host.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 250);
  }, ms);
}

/** Promise-based confirm dialog. */
export function confirmDialog({ title, message, confirmText = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const close = (v) => {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      resolve(v);
    };
    const onKey = (e) => e.key === 'Escape' && close(false);
    const overlay = h(
      'div.modal-overlay',
      { onclick: (e) => e.target === overlay && close(false) },
      h(
        'div.modal',
        { role: 'dialog', 'aria-modal': 'true' },
        h('h3', null, title),
        h('p.muted', null, message),
        h(
          'div.modal-actions',
          h('button.btn.btn-ghost', { onclick: () => close(false) }, 'Cancel'),
          h('button.btn' + (danger ? '.btn-danger' : '.btn-primary'), { onclick: () => close(true) }, confirmText)
        )
      )
    );
    document.body.append(overlay);
    document.addEventListener('keydown', onKey);
    overlay.querySelector('.btn-primary, .btn-danger')?.focus();
  });
}

export function spinner() {
  return h('div.spinner-wrap', h('div.spinner'));
}

export function debounce(fn, ms = 300) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function timeAgo(date) {
  if (!date) return '';
  const d = date.toDate ? date.toDate() : new Date(date);
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)} d ago`;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export const formatBytes = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(2)} MB`);

export const shareUrl = (username, noteId) =>
  `${location.origin}/@${username}${noteId ? '/' + noteId : ''}`;

export function setTitle(t) {
  document.title = t ? `${t} · ${BRAND.appName}` : BRAND.appName;
}

/** Promise-based text prompt dialog (used for links). */
export function promptDialog({ title, label, value = '', placeholder = '', confirmText = 'Apply', extra, type = 'url' }) {
  return new Promise((resolve) => {
    const input = h('input.input', { type, value, placeholder, autocomplete: 'off', spellcheck: 'false' });
    const close = (v) => {
      overlay.remove();
      resolve(v);
    };
    const submit = () => close(input.value.trim());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') (e.preventDefault(), submit());
      if (e.key === 'Escape') close(null);
    });
    const overlay = h(
      'div.modal-overlay',
      { onclick: (e) => e.target === overlay && close(null) },
      h(
        'div.modal',
        { role: 'dialog', 'aria-modal': 'true' },
        h('h3', null, title),
        h('label.field', null, h('span.field-label', null, label), input),
        h(
          'div.modal-actions',
          extra ? h('button.btn.btn-ghost', { onclick: () => close('') }, extra) : null,
          h('button.btn.btn-ghost', { onclick: () => close(null) }, 'Cancel'),
          h('button.btn.btn-primary', { onclick: submit }, confirmText)
        )
      )
    );
    document.body.append(overlay);
    input.focus();
    input.select();
  });
}

/** Close a popover/menu when the user clicks elsewhere or presses Escape. */
export function onOutside(el, close) {
  const handler = (e) => {
    if (!el.contains(e.target)) stop();
  };
  const key = (e) => e.key === 'Escape' && stop();
  const stop = () => {
    document.removeEventListener('pointerdown', handler, true);
    document.removeEventListener('keydown', key, true);
    close();
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('keydown', key, true);
  });
  return stop;
}

/* ========================================================================== */
/*  Steady lists                                                              */
/* ========================================================================== */

/**
 * Keyed list update — the reason the page no longer "shakes" when something is
 * saved or uploaded. Instead of rebuilding every row on each Firestore update,
 * it keeps untouched rows exactly as they are, swaps only changed rows (no
 * animation) and animates only genuinely NEW rows.
 *
 *   reconcile(listEl, items, {
 *     key:    (item) => unique id,
 *     sig:    (item) => string that changes when the row must be redrawn,
 *     render: (item) => DOM element,
 *   })
 */
export function reconcile(container, items, { key, sig = () => '', render }) {
  const first = !container._keyed;
  const old = container._keyed || new Map();
  const next = new Map();
  [...container.children].forEach((c) => { if (!c._key) c.remove(); }); // spinner / empty-state
  let prev = null;
  items.forEach((it, i) => {
    const k = key(it), s = sig(it);
    let rec = old.get(k);
    if (!rec || rec.sig !== s) {
      const el = render(it);
      el._key = k;
      if (!rec) {
        el.classList.add('enter'); // only new rows animate
        if (first) el.style.animationDelay = Math.min(i, 8) * 45 + 'ms'; // gentle stagger on first load only
      } else rec.el.replaceWith(el);
      rec = { el, sig: s };
    }
    next.set(k, rec);
    const ref = prev ? prev.nextSibling : container.firstChild;
    if (rec.el !== ref) container.insertBefore(rec.el, ref);
    prev = rec.el;
  });
  old.forEach((rec, k) => { if (!next.has(k)) rec.el.remove(); });
  container._keyed = next;
}

/** Show a single node (empty state / error) in a list and reset the keyed cache. */
export function setEmpty(container, node) {
  container._keyed = null;
  container.replaceChildren(node);
}

/**
 * Replace the children of `el`, silently skipping null / false.
 * (Plain el.replaceChildren(null) would print the word "null" on the page.)
 */
export function fill(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
}

/** Small "🕒 3h ago" label used under titles. `ts` = Firestore timestamp. */
export function timeBadge(ts) {
  return h('span.time', { title: ts?.toDate ? ts.toDate().toLocaleString() : null }, icon('clock', 12), timeAgo(ts));
}
