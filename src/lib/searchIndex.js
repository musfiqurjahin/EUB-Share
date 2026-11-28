/**
 * ============================================================================
 *  searchIndex.js — data behind the header search
 * ============================================================================
 *  Two scopes (picked automatically):
 *    • "mine"   — signed in, on my own pages  → MY notes + MY files (public and private)
 *    • "public" — on a public page (/@name or /@name/note) → ONLY that person's
 *                 PUBLIC notes + PUBLIC files. This is what visitors get, and it
 *                 is also used when the owner looks at their own public link, so
 *                 private things never show up there.
 *
 *  Pages call setPublicScope({ uid, username }) once their profile has loaded
 *  and clearPublicScope() when they are left.
 *
 *  Nothing is suggested until the user types (no "recent" presets).
 *  search(q) → { notes, files, pages }
 */
/**
 * HOW TO EXTEND — Scope rule is the privacy guarantee: on public pages ONLY listenPublicNotes/listenPublicFiles are used.
 */
import { listenMyNotes, listenPublicNotes } from './db.js';
import { listenMyFiles, listenPublicFiles } from './files.js';
import { state, subscribe } from './state.js';

let scope = null; // { uid, username } while a public page is open
let key = null; // which data set the live listeners belong to
let notes = [];
let files = [];
let loaded = { notes: false, files: false };
let unsubs = [];
const watchers = new Set();
const emit = () => watchers.forEach((fn) => fn());

/** Quick links, only offered in the "mine" scope. */
const PAGES = [
  { label: 'Dashboard', path: '/dashboard', icon: 'dashboard' },
  { label: 'Files', path: '/files', icon: 'folder' },
  { label: 'New note', path: '/new', icon: 'plus' },
  { label: 'Profile', path: '/profile', icon: 'user' },
];

export const getScope = () => scope;
export const isPublicScope = () => !!scope;
/** Can the search box be shown at all? (signed in, or on a public page) */
export const canSearch = () => !!(state.user || scope);

export function setPublicScope(s) { scope = s; stop(); emit(); }
export function clearPublicScope() { scope = null; stop(); emit(); }

function stop() {
  unsubs.forEach((u) => u());
  unsubs = []; key = null; notes = []; files = [];
  loaded = { notes: false, files: false };
}

/** Start (or switch) the live listeners for the current scope. */
export function startIndex() {
  const k = scope ? 'p:' + scope.uid : state.user ? 'm:' + state.user.uid : null;
  if (!k || k === key) return;
  stop();
  key = k;
  const done = (name) => () => { loaded[name] = true; emit(); };
  if (scope) {
    unsubs = [
      listenPublicNotes(scope.uid, (n) => { notes = n; done('notes')(); }, done('notes')),
      listenPublicFiles(scope.uid, (f) => { files = f; done('files')(); }, done('files')),
    ];
  } else {
    const uid = state.user.uid;
    unsubs = [
      listenMyNotes(uid, (n) => { notes = n; done('notes')(); }, done('notes')),
      listenMyFiles(uid, (f) => { files = f.filter((x) => x.ready !== false); done('files')(); }, done('files')),
    ];
  }
}

subscribe((s) => { if (!s.user && !scope) stop(); });

export const onIndex = (fn) => (watchers.add(fn), () => watchers.delete(fn));
export const isLoading = () => !(loaded.notes && loaded.files);

/** lower = better match; null = no match */
function score(text, q) {
  const t = (text || '').toLowerCase();
  const i = t.indexOf(q);
  if (i < 0) return null;
  return i === 0 ? 0 : t[i - 1] === ' ' ? 1 : 2;
}

export function search(q, limit = 6) {
  q = q.trim().toLowerCase();
  if (!q) return { notes: [], files: [], pages: [] };
  const rank = (arr, fields) =>
    arr.map((x) => {
      const s = fields.map((f, k) => { const sc = score(x[f], q); return sc == null ? null : sc + k * 3; }).filter((v) => v != null);
      return s.length ? { x, s: Math.min(...s) } : null;
    }).filter(Boolean).sort((a, b) => a.s - b.s).slice(0, limit).map((r) => r.x);
  return {
    notes: rank(notes, ['title', 'excerpt']),
    files: rank(files, ['name']),
    pages: scope ? [] : PAGES.filter((p) => p.label.toLowerCase().includes(q)),
  };
}
