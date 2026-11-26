import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { copyImage, downloadImage } from './clipboard.js';

/**
 * Full-screen image previewer.
 * items: [{ src, name }]   start: index to open first
 * Keys: ← → switch · + − zoom · 0 reset · Esc close
 */
export function openLightbox(items, start = 0) {
  if (!items.length) return;
  let i = start;
  let zoom = 1;
  let tx = 0, ty = 0;

  const img = h('img.lb-img', { alt: '', draggable: 'false' });
  const stage = h('div.lb-stage', img);
  const counter = h('span.lb-count');
  const zoomLabel = h('span.lb-zoom', null, '100%');

  const apply = () => {
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${zoom})`;
    zoomLabel.textContent = Math.round(zoom * 100) + '%';
    stage.classList.toggle('zoomed', zoom > 1);
  };
  const reset = () => { zoom = 1; tx = ty = 0; apply(); };
  const setZoom = (z) => { zoom = Math.min(5, Math.max(1, z)); if (zoom === 1) tx = ty = 0; apply(); };
  const show = (n) => {
    i = (n + items.length) % items.length;
    img.src = items[i].src;
    counter.textContent = items.length > 1 ? `${i + 1} / ${items.length}` : '';
    prev.hidden = next.hidden = items.length < 2;
    reset();
  };

  const tool = (ic, label, fn, cls = '') => h('button.lb-btn' + cls, { type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(ic, 18), h('span.lb-lbl', null, label));
  const copyBtn = tool('copy', 'Copy', async (e) => {
    const b = e.currentTarget;
    if (await copyImage(items[i].src)) { b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1300); }
  }, '.primary');
  const saveBtn = tool('download', 'Save', async () => {
    try { await downloadImage(items[i].src, items[i].name || `image-${i + 1}`); } catch (e) { toast(e.message, 'error'); }
  });
  const prev = h('button.lb-nav.lb-prev', { type: 'button', 'aria-label': 'Previous image', onclick: () => show(i - 1) }, icon('prev', 26));
  const next = h('button.lb-nav.lb-next', { type: 'button', 'aria-label': 'Next image', onclick: () => show(i + 1) }, icon('next', 26));

  const bar = h('div.lb-bar',
    counter,
    h('div.lb-tools',
      tool('zoomout', 'Zoom out', () => setZoom(zoom - 0.5)), zoomLabel, tool('zoomin', 'Zoom in', () => setZoom(zoom + 0.5)),
      h('span.lb-sep'), copyBtn, saveBtn),
    h('button.lb-btn.lb-close', { type: 'button', 'aria-label': 'Close', onclick: close }, icon('x', 20)));

  const overlay = h('div.lightbox', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Image preview' }, bar, stage, prev, next);

  function close() {
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.remove('open');
    setTimeout(() => overlay.remove(), 180);
    document.body.style.overflow = '';
  }
  function onKey(e) {
    if (e.key === 'Escape') (e.preventDefault(), close());
    else if (e.key === 'ArrowLeft') show(i - 1);
    else if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === '+' || e.key === '=') setZoom(zoom + 0.5);
    else if (e.key === '-') setZoom(zoom - 0.5);
    else if (e.key === '0') reset();
  }

  stage.addEventListener('click', (e) => { if (e.target === stage && zoom === 1) close(); });
  stage.addEventListener('dblclick', () => (zoom > 1 ? reset() : setZoom(2.5)));
  stage.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(zoom + (e.deltaY < 0 ? 0.25 : -0.25)); }, { passive: false });

  // drag to pan when zoomed
  let drag = null;
  stage.addEventListener('pointerdown', (e) => { if (zoom > 1) { drag = { x: e.clientX - tx, y: e.clientY - ty }; stage.setPointerCapture(e.pointerId); } });
  stage.addEventListener('pointermove', (e) => { if (drag) { tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply(); } });
  stage.addEventListener('pointerup', () => (drag = null));

  // swipe left/right on touch when not zoomed
  let sx = null;
  stage.addEventListener('touchstart', (e) => { sx = e.touches.length === 1 && zoom === 1 ? e.touches[0].clientX : null; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 60) show(i + (dx < 0 ? 1 : -1));
    sx = null;
  });

  document.body.append(overlay);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey, true);
  show(start);
  requestAnimationFrame(() => overlay.classList.add('open'));
  copyBtn.focus();
}
