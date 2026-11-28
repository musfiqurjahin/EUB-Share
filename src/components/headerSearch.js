/**
 * ============================================================================
 *  headerSearch.js — the universal search in the top bar
 * ============================================================================
 *  Closed : just a 🔍 icon button.
 *  Open   : the box expands — 🔍 on the LEFT, ✕ on the RIGHT — and suggestions
 *           (notes, files, quick links) update as you type.
 *  Keys   : "/" or Ctrl+K opens · ↑ ↓ move · Enter opens · Esc closes.
 *  Data   : src/lib/searchIndex.js.
 *  Scope  : on your own pages it searches your notes + files; on a PUBLIC page
 *           (visitors too) it searches only that person's PUBLIC notes + files.
 */
/**
 * HOW TO EXTEND — TO SEARCH SOMETHING NEW (e.g. profiles): load it in searchIndex.js, return it from search(), render one more section() in draw().
 */
import { h, onOutside } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { state } from '../lib/state.js';
import { navigate } from '../router.js';
import { startIndex, search, onIndex, isLoading, getScope, canSearch } from '../lib/searchIndex.js';
import { typeInfo } from '../lib/files.js';

/** Text with the matching part wrapped in <mark>. Built with DOM nodes (no innerHTML). */
function marked(text, q) {
  const frag = document.createDocumentFragment();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return frag.append(text), frag;
  frag.append(text.slice(0, i), h('mark', null, text.slice(i, i + q.length)), text.slice(i + q.length));
  return frag;
}

export function headerSearch() {
  const wrap = h('div.hsearch');
  const input = h('input', { type: 'text', placeholder: 'Search', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search', role: 'combobox', 'aria-expanded': 'false' });
  const iconBtn = h('button.hs-icon', { type: 'button', title: 'Search (/)', 'aria-label': 'Search', onclick: () => open() }, icon('search', 18));
  const xBtn = h('button.hs-x', { type: 'button', title: 'Close (Esc)', 'aria-label': 'Close search', tabindex: '-1', onclick: () => close() }, icon('x', 16));
  const pop = h('div.hs-pop', { role: 'listbox', hidden: true });
  wrap.append(h('div.hs-field', iconBtn, input, xBtn), pop);

  let isOpen = false;
  let results = []; // flat list of { go: () => void } in display order
  let active = -1;
  let offOutside = null;
  let offIndex = null;

  /* ---- build the suggestion list ----------------------------------------- */
  function draw() {
    const q = input.value.trim();
    pop.hidden = !isOpen || !q; // nothing is suggested until the user starts typing
    if (!q) { results = []; active = -1; return; }
    const r = search(q);
    const scope = getScope(); // set on public pages → only public things are searched
    results = [];
    const rows = [];
    const section = (label, items, mk) => {
      if (!items.length) return;
      rows.push(h('div.hs-label', null, label));
      items.forEach((it) => { const row = mk(it); row.dataset.i = results.length; results.push(row); rows.push(row); });
    };
    const item = (ic, title, meta, go, cls = '') => {
      const row = h('button.hs-item', { type: 'button', role: 'option', onmousedown: (e) => e.preventDefault(), onclick: () => (close(), go()) },
        h('span.hs-ic' + cls, icon(ic, 16)), h('span.hs-t', marked(title, q)), meta ? h('span.hs-m', null, meta) : null);
      row._go = go;
      return row;
    };
    const owner = scope ? scope.username : state.profile?.username;
    section('Notes', r.notes, (n) => item('notes', n.title || 'Untitled note', scope ? '' : n.visibility === 'public' ? 'Public' : 'Private', () => navigate(`/@${owner}/${n.id}`)));
    section('Files', r.files, (f) => { const t = typeInfo(f); return item(t.icon, f.name, t.ext, () => navigate(scope ? `/@${owner}?tab=files&q=${encodeURIComponent(f.name)}` : '/files?q=' + encodeURIComponent(f.name)), '.' + t.cls); });
    section('Go to', r.pages, (p) => item(p.icon, p.label, '', () => navigate(p.path)));
    if (!results.length) rows.push(h('div.hs-empty', isLoading() ? icon('loader', 16) : icon('search', 16), isLoading() ? 'Searching…' : 'No results'));
    pop.replaceChildren(...rows);
    setActive(results.length && q ? 0 : -1);
  }

  function setActive(i) {
    active = i;
    results.forEach((row, k) => row.classList.toggle('active', k === i));
    results[i]?.scrollIntoView({ block: 'nearest' });
  }

  /* ---- open / close -------------------------------------------------------- */
  function open() {
    if (isOpen) return input.focus();
    isOpen = true;
    startIndex(); // starts the live index the first time
    input.placeholder = getScope() ? `Search @${getScope().username}` : 'Search notes & files';
    wrap.classList.add('open');
    input.setAttribute('aria-expanded', 'true');
    xBtn.tabIndex = 0;
    draw();
    offOutside = onOutside(wrap, close);
    setTimeout(() => input.focus(), 30); // after the expand animation starts
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    wrap.classList.remove('open');
    input.setAttribute('aria-expanded', 'false');
    pop.hidden = true;
    xBtn.tabIndex = -1;
    input.value = '';
    input.blur();
    offOutside?.();
  }

  // keep results + visibility in sync with the data / scope (runs for as long as the header exists)
  const sync = () => {
    if (!wrap.isConnected) return offIndex?.();
    wrap.classList.toggle('hs-off', !canSearch());
    if (isOpen) { startIndex(); draw(); }
  };
  offIndex = onIndex(sync);
  sync();

  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (results.length) setActive((active + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (results.length) setActive((active - 1 + results.length) % results.length); }
    else if (e.key === 'Enter') { e.preventDefault(); const row = results[active >= 0 ? active : 0]; if (row) { close(); row._go(); } }
  });

  // global shortcuts: "/" and Ctrl/Cmd+K
  const onKey = (e) => {
    if (!wrap.isConnected) return document.removeEventListener('keydown', onKey);
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      open();
    }
  };
  document.addEventListener('keydown', onKey);
  return wrap;
}
