/**
 * HOW TO EXTEND — TO ADD A TOOL BUTTON: create it with tool(icon, label, fn) and put it in `bar`. Gestures are in the pointer section.
 */
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { copyImage, downloadImage } from './clipboard.js';
import { dataUrlBytes } from './image.js';

const fmtBytes = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

/**
 * Premium image previewer.
 *   items:  [{ src, name, caption? }]
 *   start:  index to open
 *   origin: optional <img>/element — the image grows out of it and shrinks back into it
 *   onClose: optional callback after it has closed (e.g. to free a blob: URL)
 *
 * Mouse : wheel zoom at cursor · drag to pan · double-click zoom · ← → · Esc · + − 0 · 1 (actual size) · R rotate
 * Touch : pinch zoom · drag to pan · double-tap zoom · swipe ←/→ to switch · swipe ↓/↑ to dismiss
 */
export function openLightbox(items, start = 0, { origin = null, onClose = null } = {}) {
  if (!items?.length) return;
  const multi = items.length > 1;
  let i = Math.min(Math.max(start, 0), items.length - 1);
  const st = { s: 1, x: 0, y: 0, r: 0 };
  let nat = { w: 1, h: 1 };
  let fit = 1;
  let closing = false;
  const prevFocus = document.activeElement;

  /* ---------- DOM ---------- */
  const img = h('img.lb-img', { alt: '', draggable: 'false' });
  const spin = h('div.lb-spin');
  const frame = h('div.lb-frame', img);
  const stage = h('div.lb-stage', frame, spin);
  const title = h('div.lb-title');
  const meta = h('div.lb-meta');
  const counter = h('span.lb-count');
  const zoomLabel = h('button.lb-zoom', { type: 'button', title: 'Reset zoom', onclick: () => fitView(true) }, '100%');

  const tool = (ic, label, fn, cls = '') =>
    h('button.lb-btn' + cls, { type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(ic, 18), h('span.lb-lbl', null, label));

  const copyBtn = tool('copy', 'Copy', async (e) => {
    const b = e.currentTarget;
    if (await copyImage(items[i].src)) {
      b.classList.add('done');
      b.replaceChildren(icon('check', 18), h('span.lb-lbl', null, 'Copied'));
      setTimeout(() => { b.classList.remove('done'); b.replaceChildren(icon('copy', 18), h('span.lb-lbl', null, 'Copy')); }, 1400);
    }
  }, '.primary');
  const saveBtn = tool('download', 'Save', async () => {
    try { await downloadImage(items[i].src, items[i].name || `image-${i + 1}`); toast('Image saved', 'success'); }
    catch (e) { toast('Could not save this image', 'error'); }
  });
  const rotBtn = tool('rotate', 'Rotate', () => rotate());
  const actualBtn = tool('actual', '1:1', () => actualSize());

  const prev = h('button.lb-nav.lb-prev', { type: 'button', 'aria-label': 'Previous image', onclick: () => go(-1) }, icon('prev', 26));
  const next = h('button.lb-nav.lb-next', { type: 'button', 'aria-label': 'Next image', onclick: () => go(1) }, icon('next', 26));
  prev.hidden = next.hidden = !multi;

  const thumbs = multi
    ? h('div.lb-thumbs', items.map((it, k) => h('button.lb-thumb', { type: 'button', 'aria-label': `Image ${k + 1}`, onclick: () => show(k, Math.sign(k - i) || 1) }, h('img', { src: it.src, alt: '', draggable: 'false', loading: 'lazy' }))))
    : null;

  const bar = h('div.lb-bar',
    h('div.lb-info', title, meta),
    h('div.lb-tools',
      h('div.lb-zoomgrp', tool('zoomout', 'Zoom out', () => zoomBy(1 / 1.35)), zoomLabel, tool('zoomin', 'Zoom in', () => zoomBy(1.35))),
      actualBtn, rotBtn, h('span.lb-sep'), copyBtn, saveBtn),
    h('div.lb-end', counter, h('button.lb-btn.lb-close', { type: 'button', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close() }, icon('x', 20))));

  const overlay = h('div.lightbox', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Image preview' }, bar, stage, prev, next, thumbs);

  /* ---------- geometry ---------- */
  const stageSize = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  const odd = () => st.r % 180 !== 0;
  const maxScale = () => Math.max(5, 3 / fit);

  function clamp() {
    const { w, h: hh } = stageSize();
    const dw = (odd() ? nat.h : nat.w) * fit * st.s;
    const dh = (odd() ? nat.w : nat.h) * fit * st.s;
    const mx = Math.max(0, (dw - w) / 2), my = Math.max(0, (dh - hh) / 2);
    st.x = Math.min(mx, Math.max(-mx, st.x));
    st.y = Math.min(my, Math.max(-my, st.y));
  }
  function render() {
    img.style.transform = `translate3d(${st.x}px, ${st.y}px, 0) rotate(${st.r}deg) scale(${st.s})`;
    const pct = Math.round(st.s * fit * 100);
    zoomLabel.textContent = pct + '%';
    stage.classList.toggle('zoomed', st.s > 1.001);
  }
  function layout() {
    const { w, h: hh } = stageSize();
    const iw = odd() ? nat.h : nat.w, ih = odd() ? nat.w : nat.h;
    fit = Math.min((w - 24) / iw, (hh - 16) / ih, 4);
    img.style.width = nat.w * fit + 'px';
    img.style.height = nat.h * fit + 'px';
    clamp();
    render();
  }
  const smooth = (on) => img.classList.toggle('smooth', on);

  function setScale(ns, cx, cy, animate = true) {
    ns = Math.min(maxScale(), Math.max(1, ns));
    const { w, h: hh } = stageSize();
    const px = (cx ?? w / 2) - w / 2, py = (cy ?? hh / 2) - hh / 2;
    const k = ns / st.s;
    st.x = px - (px - st.x) * k;
    st.y = py - (py - st.y) * k;
    st.s = ns;
    if (ns === 1) { st.x = 0; st.y = 0; }
    smooth(animate);
    clamp();
    render();
  }
  const zoomBy = (k) => setScale(st.s * k);
  function fitView() { st.r = st.r; setScale(1); }
  function actualSize() { setScale(st.s > 1.01 && Math.abs(st.s * fit - 1) < 0.02 ? 1 : Math.max(1, 1 / fit)); }
  function rotate() {
    smooth(true);
    st.r += 90;
    st.s = 1; st.x = st.y = 0;
    layout();
  }

  /* ---------- show / navigate ---------- */
  function updateInfo() {
    const it = items[i];
    title.textContent = it.caption || it.name || `Image ${i + 1}`;
    const bytes = /^data:image\/(jpeg|png|webp|gif);base64/.test(it.src) ? fmtBytes(dataUrlBytes(it.src)) : '';
    meta.textContent = [nat.w > 1 ? `${nat.w} × ${nat.h}` : '', bytes].filter(Boolean).join(' · ');
    counter.textContent = multi ? `${i + 1} / ${items.length}` : '';
    thumbs?.querySelectorAll('.lb-thumb').forEach((t, k) => {
      t.classList.toggle('active', k === i);
      if (k === i) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    });
  }

  function show(n, dir = 0, first = false) {
    i = (n + items.length) % items.length;
    st.s = 1; st.x = st.y = 0; st.r = 0;
    smooth(false);
    spin.classList.add('on');
    img.style.opacity = '0';
    const src = items[i].src;
    const loader = new Image();
    if (/^https?:/i.test(src)) loader.referrerPolicy = 'no-referrer';
    loader.onload = loader.onerror = async () => {
      if (items[i].src !== src) return;
      nat = { w: loader.naturalWidth || 1, h: loader.naturalHeight || 1 };
      img.src = src;
      spin.classList.remove('on');
      layout();
      updateInfo();
      img.style.opacity = '1';
      if (first && origin?.isConnected) flipIn();
      else if (dir) frame.animate([{ opacity: 0, transform: `translateX(${dir * 70}px) scale(.96)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' });
      else if (!first) frame.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' });
    };
    loader.src = src;
    updateInfo();
    // warm the neighbours
    if (multi) [i - 1, i + 1].forEach((k) => { const n2 = new Image(); n2.src = items[(k + items.length) % items.length].src; });
  }
  const go = (d) => multi && show(i + d, d);

  /* ---------- open / close animations (FLIP from the thumbnail) ---------- */
  function flipIn() {
    const from = origin.getBoundingClientRect();
    const to = frame.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const k = from.width / to.width;
    frame.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})`, borderRadius: '12px' }, { transform: 'none', borderRadius: '10px' }], { duration: 420, easing: 'cubic-bezier(.2,.85,.25,1)' });
  }
  function close() {
    if (closing) return;
    closing = true;
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', layout);
    overlay.classList.remove('open');
    document.body.style.overflow = '';
    const done = () => { overlay.remove(); onClose?.(); try { prevFocus?.focus?.({ preventScroll: true }); } catch { /* gone */ } };
    if (origin?.isConnected && st.s === 1 && st.r === 0 && i === start) {
      const from = frame.getBoundingClientRect();
      const to = origin.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const a = frame.animate([{ transform: `translate(${st.x}px, ${st.y}px)` }, { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})`, opacity: 0.2 }], { duration: 300, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
      a.onfinish = done;
    } else setTimeout(done, 200);
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (k === '+' || k === '=') zoomBy(1.35);
    else if (k === '-') zoomBy(1 / 1.35);
    else if (k === '0') setScale(1);
    else if (k === '1') actualSize();
    else if (k === 'r' || k === 'R') rotate();
    else if (k === 'Tab') {
      const f = [...overlay.querySelectorAll('button:not([hidden])')];
      if (!f.length) return;
      const a = document.activeElement, idx = f.indexOf(a);
      if (e.shiftKey && idx <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && idx === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }

  /* ---------- pointer gestures ---------- */
  const ptrs = new Map();
  let pan = null, pinch = null, swipe = null, lastTap = 0, tapStart = null;

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
    setScale(st.s * k, e.clientX - r.left, e.clientY - r.top, false);
  }, { passive: false });

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.lb-nav')) return;
    stage.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tapStart = { x: e.clientX, y: e.clientY, t: performance.now(), onBg: !e.target.closest('.lb-frame') };
    smooth(false);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: st.s };
      pan = swipe = null;
    } else if (st.s > 1.001) pan = { x: e.clientX - st.x, y: e.clientY - st.y };
    else swipe = { x: e.clientX, y: e.clientY, axis: null };
  });

  stage.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = stage.getBoundingClientRect();
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setScale(pinch.s * (d / pinch.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, false);
    } else if (pan) {
      st.x = e.clientX - pan.x; st.y = e.clientY - pan.y;
      clamp(); render();
    } else if (swipe) {
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (!swipe.axis && Math.hypot(dx, dy) > 10) swipe.axis = Math.abs(dx) > Math.abs(dy) && multi ? 'x' : 'y';
      if (swipe.axis === 'x') { st.x = dx; render(); }
      else if (swipe.axis === 'y') { st.y = dy; render(); overlay.style.setProperty('--fade', String(Math.max(0.25, 1 - Math.abs(dy) / 420))); }
    }
  });

  const endPtr = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) { pinch = null; if (st.s < 1.02) setScale(1); } return; }
    const moved = tapStart ? Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) : 99;
    const quick = tapStart && performance.now() - tapStart.t < 300;
    if (swipe?.axis === 'x') {
      const dx = st.x; smooth(true);
      if (Math.abs(dx) > 70) { st.x = 0; go(dx < 0 ? 1 : -1); } else { st.x = 0; render(); }
    } else if (swipe?.axis === 'y') {
      const dy = st.y; smooth(true);
      overlay.style.setProperty('--fade', '1');
      if (Math.abs(dy) > 110) { st.y = 0; close(); } else { st.y = 0; render(); }
    } else if (moved < 8 && quick) {
      const now = performance.now();
      if (now - lastTap < 320) {
        const r = stage.getBoundingClientRect();
        setScale(st.s > 1.01 ? 1 : Math.min(maxScale(), Math.max(2.5, 1 / fit)), e.clientX - r.left, e.clientY - r.top);
        lastTap = 0;
      } else {
        lastTap = now;
        if (tapStart.onBg && st.s <= 1.001) close();
      }
    }
    pan = swipe = null;
  };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);

  /* ---------- go ---------- */
  document.body.append(overlay);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', layout);
  requestAnimationFrame(() => overlay.classList.add('open'));
  show(i, 0, true);
  overlay.tabIndex = -1;
  overlay.focus({ preventScroll: true });
}
