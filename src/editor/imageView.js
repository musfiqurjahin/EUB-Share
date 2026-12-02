/**
 * ============================================================================
 *  imageView.js — the image inside the editor (Google-Docs style)
 * ============================================================================
 *  Nothing is highlighted until you CLICK the image. After a click it gets a border, 8 resize handles and a
 *  floating bar:
 *    • drag the picture            → pick it up. A box with THREE suggestions (Left · Center · Right) opens between the
 *                                    blocks where it would land; the text moves apart live, so it NEVER lands on top of
 *                                    text. The suggestion under the pointer is highlighted. The image always sits on its own
 *                                    line and the text stays below it (text wrapping is an optional bar button). Esc cancels.
 *    • drag a corner / side handle → resize (aspect ratio kept; saved as % of the page width)
 *    • title under the image       → click the image, type in the field below it, Enter (also the "T" button)
 *    • floating bar                → align · title · wrap text · border (width, style, colour, corners) · reset size · delete
 *  Saved as attributes on the image node: width, align, wrap, caption (title), borderWidth, borderStyle, borderColor, radius.
 *  Visitors get a plain <img style="…" data-align data-wrap> (lib/sanitize.js allows exactly that).
 */
/**
 * HOW TO EXTEND — New image option: add an attribute in SizedImage (extensions.js), apply it in apply() below, allow its style in lib/sanitize.js and read it in pages/noteView.js.
 */
import { NodeSelection } from '@tiptap/pm/state';
import { slotKey } from './imageSlot.js';

const el = (tag, cls, attrs = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const svg = (d) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  left: svg('<path d="M3 6h18M3 12h12M3 18h16"/>'),
  center: svg('<path d="M3 6h18M6 12h12M4 18h16"/>'),
  right: svg('<path d="M3 6h18M9 12h12M5 18h16"/>'),
  wrap: svg('<rect x="3" y="4" width="8" height="8" rx="1"/><path d="M14 5h7M14 9h7M3 16h18M3 20h14"/>'),
  border: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><rect x="8" y="8" width="8" height="8" rx="1"/>'),
  title: svg('<path d="M5 5h14M12 5v14M9 19h6"/>'),
  reset: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  trash: svg('<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
};
const COLORS = ['#1d1a16', '#ffffff', '#e11d48', '#f59e0b', '#16a34a', '#2563eb', '#7c3aed', '#64748b'];
const STYLES = [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted'], ['double', 'Double']];
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const MAX_WRAP_WIDTH = 70; // images wider than this (% of the page) never wrap — there would be no room for text beside them

/** set just before a MOVE so the freshly created view of the moved image comes back selected + "picked" */
let pickNext = false;

export function createImageView(initialNode, getPos, editor) {
  let node = initialNode;
  const cont = () => editor.view.dom; // the page the image lives in
  const widthPct = () => parseFloat(node.attrs.width) || 50;
  const wraps = () => !!node.attrs.wrap && (node.attrs.align || 'left') !== 'center';

  const dom = el('div', 'img-nv');
  const frame = el('div', 'img-frame');
  const img = el('img', 'img-pic', { draggable: 'false' });
  const tip = el('div', 'img-tip');
  const box = el('div', 'img-box'); // the picture itself (+ handles); the title sits below it, inside the frame
  box.append(img, tip);
  frame.append(box);

  /* ---- resize handles ---- */
  ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach((dir) => {
    const hnd = el('span', `img-handle h-${dir}`, { draggable: 'false' });
    hnd.addEventListener('pointerdown', (e) => startResize(e, dir));
    box.append(hnd);
  });

  /* ---- title under the image: click the image, type, press Enter ---- */
  const cap = el('div', 'img-cap');
  const capText = el('div', 'img-cap-text');
  const capInput = el('input', 'img-cap-input', { type: 'text', maxlength: '160', placeholder: 'Add a title…', 'aria-label': 'Image title', spellcheck: 'true' });
  capInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); capInput.blur(); editor.view.focus(); }
    else if (e.key === 'Escape') { capInput.value = node.attrs.caption || ''; capInput.blur(); editor.view.focus(); }
  });
  capInput.addEventListener('change', () => commit({ caption: capInput.value.replace(/\s+/g, ' ').trim().slice(0, 160) }));
  cap.append(capText, capInput);
  frame.append(cap);

  /* ---- floating bar ---- */
  const bar = el('div', 'img-bar');
  const barBtn = (key, title, onClick) => {
    const b = el('button', 'img-bar-btn', { type: 'button', title, 'aria-label': title });
    b.innerHTML = ICONS[key];
    b.addEventListener('click', onClick);
    return b;
  };
  const alignBtns = ['left', 'center', 'right'].map((a) => barBtn(a, 'Align ' + a, () => commit(a === 'center' ? { align: a, wrap: false } : { align: a })));
  const wrapBtn = barBtn('wrap', 'Optional: let text flow beside the image', () => {
    if (node.attrs.wrap && node.attrs.align !== 'center') return commit({ wrap: false });
    commit({ wrap: true, align: node.attrs.align === 'right' ? 'right' : 'left', ...(widthPct() > MAX_WRAP_WIDTH ? { width: '40%' } : {}) });
  });
  const titleBtn = barBtn('title', 'Add a title under the image', () => { capInput.focus(); capInput.select(); });
  const borderBtn = barBtn('border', 'Border', () => panel.classList.toggle('open'));
  bar.append(...alignBtns, el('span', 'img-sep'), titleBtn, wrapBtn, borderBtn, barBtn('reset', 'Reset size', () => commit({ width: '50%' })), el('span', 'img-sep'), barBtn('trash', 'Delete image', () => {
    const pos = getPos();
    if (typeof pos === 'number') editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
  }));

  /* ---- border panel ---- */
  const panel = el('div', 'img-panel');
  const rowOf = (label, ...kids) => { const r = el('div', 'ip-row'); const l = el('span', 'ip-label'); l.textContent = label; r.append(l, ...kids); return r; };
  const withBorder = () => ((node.attrs.borderWidth ?? 2) > 0 ? {} : { borderWidth: 3 });
  const range = (min, max, key, unit) => {
    const input = el('input', 'ip-range', { type: 'range', min, max, step: 1 });
    const out = el('b', 'ip-val');
    input.addEventListener('input', () => { out.textContent = input.value + unit; liveBorder({ [key]: Number(input.value) }); });
    input.addEventListener('change', () => commit({ [key]: Number(input.value) }));
    return { input, out, node: [input, out] };
  };
  const wRange = range(0, 12, 'borderWidth', 'px');
  const rRange = range(0, 48, 'radius', 'px');
  const styleBtns = STYLES.map(([v, label]) => {
    const b = el('button', 'ip-chip', { type: 'button' });
    b.textContent = label;
    b.dataset.v = v;
    b.addEventListener('click', () => commit({ borderStyle: v, ...withBorder() }));
    return b;
  });
  const dots = COLORS.map((c) => {
    const b = el('button', 'ip-dot', { type: 'button', 'aria-label': c });
    b.style.background = c;
    b.dataset.v = c;
    b.addEventListener('click', () => commit({ borderColor: c, ...withBorder() }));
    return b;
  });
  const custom = el('input', 'ip-color', { type: 'color', title: 'Custom colour' });
  custom.addEventListener('change', () => commit({ borderColor: custom.value, ...withBorder() }));
  const none = el('button', 'ip-chip', { type: 'button' });
  none.textContent = 'No border';
  none.addEventListener('click', () => commit({ borderWidth: 0 }));
  panel.append(rowOf('Width', ...wRange.node), rowOf('Style', ...styleBtns), rowOf('Colour', ...dots, custom), rowOf('Corners', ...rRange.node), none);
  frame.append(bar, panel);
  dom.append(frame);

  /* ---- paint the saved attributes ---- */
  function apply() {
    const a = node.attrs;
    dom.dataset.align = a.align || 'left';
    const w = wraps();
    dom.classList.toggle('wrap', w); // wrapped = floated, the text flows around it
    if (w) { dom.style.width = a.width || '40%'; frame.style.width = '100%'; }
    else { dom.style.width = ''; frame.style.width = a.width || '50%'; }
    if (img.getAttribute('src') !== a.src) img.setAttribute('src', a.src);
    img.setAttribute('alt', a.alt || '');
    if (a.title) img.setAttribute('title', a.title); else img.removeAttribute('title');
    const c = a.caption || '';
    capText.textContent = c;
    if (document.activeElement !== capInput) capInput.value = c;
    cap.classList.toggle('has', !!c);
    titleBtn.classList.toggle('on', !!c);
    liveBorder({});
    alignBtns.forEach((b, i) => b.classList.toggle('on', (a.align || 'left') === ['left', 'center', 'right'][i]));
    wrapBtn.classList.toggle('on', w);
    borderBtn.classList.toggle('on', (a.borderWidth ?? 2) > 0);
    wRange.input.value = a.borderWidth ?? 2; wRange.out.textContent = (a.borderWidth ?? 2) + 'px';
    rRange.input.value = a.radius ?? 8; rRange.out.textContent = (a.radius ?? 8) + 'px';
    styleBtns.forEach((b) => b.classList.toggle('on', (a.borderStyle || 'solid') === b.dataset.v));
    dots.forEach((b) => b.classList.toggle('on', (a.borderColor || '').toLowerCase() === b.dataset.v));
    if (/^#[0-9a-f]{6}$/i.test(a.borderColor || '')) custom.value = a.borderColor;
  }
  /** Border from the saved attrs (+ optional unsaved overrides while a slider is dragged). Unset = the site's classic look. */
  function liveBorder(over) {
    const a = { ...node.attrs, ...over };
    const w = a.borderWidth ?? 2;
    img.style.borderWidth = w + 'px';
    img.style.borderStyle = w ? a.borderStyle || 'solid' : 'none';
    img.style.borderColor = a.borderColor || '#1d1a16';
    img.style.borderRadius = (a.radius ?? 8) + 'px';
  }

  /** Save attribute changes (one undo step). */
  function commit(patch) {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    const { state, view } = editor;
    view.dispatch(state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch }));
  }

  /* ---- "picked" = the user clicked it: only then show border, handles and bar ---- */
  function pick() {
    dom.classList.add('picked'); // before the selection changes, so the toolbar already sees it
    const pos = getPos();
    if (typeof pos !== 'number') return;
    const { state, view } = editor;
    view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
    view.focus();
  }

  /* ================================================================== drag to move (with "pre space") */
  img.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection, no native image drag
    pick();
    const sx = e.clientX, sy = e.clientY;
    let st = null;
    const finish = (drop) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      if (st) endDrag(st, drop);
    };
    const move = (ev) => {
      if (!st) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        st = beginDrag(sx, sy);
      }
      dragTo(st, ev);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const key = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); finish(false); } };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
  });

  function beginDrag(sx, sy) {
    const fr = box.getBoundingClientRect();
    const ghost = el('div', 'img-ghost');
    const gi = el('img');
    gi.src = img.src;
    gi.style.cssText = `width:100%;display:block;border-radius:${img.style.borderRadius};border:${img.style.borderWidth} ${img.style.borderStyle} ${img.style.borderColor}`;
    ghost.style.width = Math.min(fr.width, 190) + 'px'; // a small ghost beside the pointer, so you can see what you are pointing at
    ghost.append(gi);
    document.body.append(ghost);
    dom.style.display = 'none'; // the picture is "lifted" out of the page; the text closes up

    // snapshot of where blocks start (page coordinates), measured WITHOUT the image and without the suggestions
    const { view } = editor;
    const slots = [];
    let bottom = null;
    view.state.doc.forEach((n, offset) => {
      const d = view.nodeDOM(offset);
      if (!d || d === dom || !d.getBoundingClientRect) return;
      const r = d.getBoundingClientRect();
      slots.push({ pos: offset, y: r.top + scrollY });
      bottom = r.bottom + scrollY;
    });
    slots.push({ pos: view.state.doc.content.size, y: bottom ?? fr.top + scrollY });
    return { ghost, slots, h: fr.height, slot: null, align: node.attrs.align || 'left', wrap: false, canWrap: widthPct() <= MAX_WRAP_WIDTH, key: '' };
  }

  function dragTo(st, ev) {
    st.ghost.style.left = ev.clientX + 16 + 'px';
    st.ghost.style.top = ev.clientY + 16 + 'px';

    /* --- which gap between blocks? Calm: the choice only changes when another gap is clearly closer (hysteresis) --- */
    let y = ev.clientY + scrollY;
    const box = document.querySelector('.img-slot');
    if (box) { // the suggestion box pushes the text below it down: undo that shift so the pointer is compared with the ORIGINAL layout
      const r = box.getBoundingClientRect();
      const top = r.top + scrollY, h = r.height + 18;
      if (y > top + h) y -= h; else if (y > top && st.slot) y = st.slot.y; // pointing at the box itself = keep this gap
    }
    let best = st.slots[0];
    for (const s of st.slots) if (Math.abs(s.y - y) < Math.abs(best.y - y)) best = s;
    if (st.slot && best !== st.slot && Math.abs(st.slot.y - y) - Math.abs(best.y - y) < 34) best = st.slot; // stay put unless clearly closer
    const slot = best;

    /* --- which of the three suggestions? thirds of the page, with a dead zone so it does not flicker at the borders --- */
    const cr = cont().getBoundingClientRect();
    const f = (ev.clientX - cr.left) / Math.max(1, cr.width);
    const m = 30 / Math.max(1, cr.width);
    let align = st.align;
    if (align === 'left' && f > 1 / 3 + m) align = 'center';
    else if (align === 'right' && f < 2 / 3 - m) align = 'center';
    if (align === 'center') align = f < 1 / 3 - m ? 'left' : f > 2 / 3 + m ? 'right' : 'center';
    const wrap = false; // dropping never makes text flow beside the image — the text stays below it (wrapping is an optional button)

    const key = `${slot.pos}|${align}|${wrap}`;
    if (key !== st.key) { // only touch the editor when the suggestion really changes
      st.key = key; st.slot = slot; st.align = align; st.wrap = wrap;
      const { state, view } = editor;
      view.dispatch(state.tr.setMeta(slotKey, { pos: slot.pos, align, canWrap: st.canWrap, height: st.h }).setMeta('addToHistory', false));
    }
    if (ev.clientY > innerHeight - 70) scrollBy(0, 10); else if (ev.clientY < 70) scrollBy(0, -10); // gentle edge auto-scroll
  }

  function endDrag(st, drop) {
    st.ghost.remove();
    dom.style.display = '';
    const { state, view } = editor;
    let tr = state.tr.setMeta(slotKey, null);
    const srcPos = getPos();
    if (!drop || !st.slot || typeof srcPos !== 'number') return view.dispatch(tr.setMeta('addToHistory', false));

    const attrs = { ...node.attrs, align: st.align, wrap: st.wrap };
    const size = node.nodeSize;
    let selPos;
    if (st.slot.pos === srcPos || st.slot.pos === srcPos + size) { // dropped back where it was: only the alignment may change
      tr = tr.setNodeMarkup(srcPos, undefined, attrs);
      selPos = srcPos;
    } else {
      tr = tr.delete(srcPos, srcPos + size);
      selPos = st.slot.pos > srcPos ? st.slot.pos - size : st.slot.pos;
      tr = tr.insert(selPos, node.type.create(attrs));
      if (selPos + size >= tr.doc.content.size) tr = tr.insert(tr.doc.content.size, state.schema.nodes.paragraph.create()); // always leave a line to type on
      pickNext = true;
    }
    view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, selPos)));
    view.focus();
  }

  /* ================================================================== resize with the handles */
  function startResize(e, dir) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const cr = cont().getBoundingClientRect(), fr = box.getBoundingClientRect();
    const fullW = cr.width || 1;
    const startW = fr.width, ratio = fr.height / fr.width;
    const startX = e.clientX, startY = e.clientY;
    const sx = dir.includes('w') ? -1 : dir === 'n' || dir === 's' ? 0 : 1;
    const sy = dir.startsWith('n') ? -1 : dir.startsWith('s') ? 1 : 0;
    const box = wraps() ? dom : frame; // the element that carries the width
    let pct = (startW / fullW) * 100;
    dom.classList.add('resizing');
    const move = (ev) => {
      const dx = sx * (ev.clientX - startX);
      const dy = (sy * (ev.clientY - startY)) / Math.max(ratio, 0.05); // vertical drags convert to width through the ratio
      const w = clamp(startW + (Math.abs(dx) >= Math.abs(dy) ? dx : dy), 48, fullW);
      pct = (w / fullW) * 100;
      box.style.width = pct.toFixed(1) + '%';
      tip.textContent = Math.round(pct) + '%';
      tip.classList.add('show');
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      dom.classList.remove('resizing');
      tip.classList.remove('show');
      commit({ width: pct.toFixed(1) + '%', ...(pct > MAX_WRAP_WIDTH ? { wrap: false } : {}) });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  apply();
  if (pickNext) { pickNext = false; dom.classList.add('picked'); } // an image that was just moved stays selected

  return {
    dom,
    update(next) {
      if (next.type !== node.type) return false;
      node = next;
      apply();
      return true;
    },
    // pointer / mouse / touch / drag events on the picture, handles, bar and panel are handled here, not by ProseMirror
    stopEvent(event) {
      const t = event.target;
      if (!t || !t.closest) return false;
      if (t.closest('.img-handle, .img-bar, .img-panel, .img-cap')) return true;
      return t.closest('.img-frame') && /^(pointer|mouse|touch|drag|click|dblclick)/.test(event.type);
    },
    ignoreMutation: () => true,
    selectNode() { dom.classList.add('ProseMirror-selectednode'); },
    deselectNode() { dom.classList.remove('ProseMirror-selectednode', 'picked'); panel.classList.remove('open'); },
  };
}
