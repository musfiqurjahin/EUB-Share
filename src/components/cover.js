import { h } from '../lib/ui.js';
import { openLightbox } from '../lib/lightbox.js';

/**
 * Animated cover. With a photo: slow Ken-Burns drift + parallax on scroll + shimmer sweep.
 * Without: a living gradient with floating blobs. Click → full-screen preview (when there is a photo).
 * Returns { el, stop, set(url) }.
 */
export function cover(url, { name = 'cover', parallax = true, preview = true } = {}) {
  const art = h('div.cover-art');
  const el = h('div.cover', art);
  const img = h('img.cover-img', { alt: '', draggable: 'false' });
  let onScroll = null;

  const stop = () => { if (onScroll) window.removeEventListener('scroll', onScroll); onScroll = null; };
  const set = (u) => {
    stop();
    el.classList.toggle('has-photo', !!u);
    el.classList.toggle('par', !!u && parallax);
    if (!u) {
      art.replaceChildren(h('i.blob.b1'), h('i.blob.b2'), h('i.blob.b3'), h('i.grain'));
      el.onclick = null; el.removeAttribute('role'); el.removeAttribute('tabindex'); el.title = '';
      return;
    }
    img.src = u;
    img.classList.remove('ready');
    img.onload = () => img.classList.add('ready');
    art.replaceChildren(img, h('i.shine'));
    if (preview) {
      el.setAttribute('role', 'button'); el.tabIndex = 0; el.title = 'Click to preview';
      const open = () => openLightbox([{ src: u, name: `${name}-cover`, caption: 'Cover photo' }], 0, { origin: img });
      el.onclick = open;
      el.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open());
    }
    if (parallax && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let raf = 0;
      onScroll = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; art.style.transform = `translate3d(0, ${Math.min(60, scrollY * 0.25)}px, 0)`; });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  };
  set(url);
  return { el, stop, set };
}
