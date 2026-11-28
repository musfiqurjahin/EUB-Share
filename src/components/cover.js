/**
 * ============================================================================
 *  cover.js — the wide cover at the top of a profile
 * ============================================================================
 *  cover(url, options) → { el, set(url), stop() }
 *
 *   • url given  → the photo, with a slow drift, parallax on scroll and a
 *                  light sweep. Click it to open the full-screen previewer.
 *   • url empty  → the default EUB-CSE banner (see banner.js).
 *   Both can be clicked to preview full-screen (copy / save available there).
 *
 *  Always call `stop()` when the page is left (it removes the scroll listener).
 */
/**
 * HOW TO EXTEND — TO CHANGE THE COVER SIZE: .cover height in style.css. TO CHANGE THE DEFAULT ARTWORK: banner.js.
 */
import { h } from '../lib/ui.js';
import { openLightbox } from '../lib/lightbox.js';
import { defaultBanner, bannerDataUrl } from './banner.js';

export function cover(url, { name = 'cover', parallax = true, preview = true } = {}) {
  const art = h('div.cover-art');
  const el = h('div.cover', art);
  const img = h('img.cover-img', { alt: '', draggable: 'false' });
  let onScroll = null;

  const stop = () => {
    if (onScroll) window.removeEventListener('scroll', onScroll);
    onScroll = null;
  };

  /** Swap the cover (photo ↔ default banner) without rebuilding the element. */
  const set = (u) => {
    stop();
    art.style.transform = '';
    el.classList.toggle('has-photo', !!u);
    el.classList.toggle('par', !!u && parallax);

    // ---- no photo → default banner -----------------------------------
    if (!u) {
      const banner = defaultBanner();
      art.replaceChildren(banner, h('i.shine'));
      if (preview) {
        // the default banner can be previewed full-screen just like a photo
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
        el.title = 'Preview';
        const open = () => openLightbox([{ src: bannerDataUrl(), name: 'eub-cse-banner', caption: 'Cover banner' }], 0, { origin: banner });
        el.onclick = open;
        el.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open());
      }
      else { el.onclick = el.onkeydown = null; el.removeAttribute('role'); el.removeAttribute('tabindex'); el.title = ''; }
      return;
    }

    // ---- photo ---------------------------------------------------------
    img.src = u;
    img.classList.remove('ready');
    img.onload = () => img.classList.add('ready');
    art.replaceChildren(img, h('i.shine'));

    if (preview) {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.title = 'Preview';
      const open = () => openLightbox([{ src: u, name: `${name}-cover`, caption: 'Cover photo' }], 0, { origin: img });
      el.onclick = open;
      el.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open());
    }

    // gentle parallax: the photo moves slower than the page
    if (parallax && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let raf = 0;
      onScroll = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          art.style.transform = `translate3d(0, ${Math.min(60, scrollY * 0.25)}px, 0)`;
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  };

  set(url);
  return { el, stop, set };
}
