/**
 * HOW TO EXTEND — Call notFound(app, [], { title, message }) from any page to show the animated 404 (private content uses it too).
 */
import { h, setTitle } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell } from '../components/navbar.js';
import { state } from '../lib/state.js';

/**
 * ============================================================================
 *  notFound.js — animated "404" page (also shown for PRIVATE profiles/notes)
 * ============================================================================
 *  Usage:  notFound(app, [], { title, message })
 *  Artwork is inline SVG; its animation classes are the ".nf-*" rules in style.css.
 */
/** Animated illustration: floating note with a magnifier, drifting stars, soft shadow. Pure inline SVG + CSS. */
const art = () =>
  h('div.nf-art', {
    'aria-hidden': 'true',
    html: `
<svg viewBox="0 0 320 240" width="320" height="240" role="img">
  <defs>
    <linearGradient id="nfg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="#e4572e"/></linearGradient>
  </defs>
  <g class="nf-stars">
    <path class="nf-star s1" d="M52 62l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/>
    <path class="nf-star s2" d="M268 48l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>
    <circle class="nf-dot d1" cx="278" cy="150" r="4"/>
    <circle class="nf-dot d2" cx="38" cy="148" r="3"/>
    <circle class="nf-dot d3" cx="236" cy="22" r="3"/>
  </g>
  <ellipse class="nf-shadow" cx="160" cy="214" rx="82" ry="9"/>
  <g class="nf-float">
    <g class="nf-note">
      <rect x="92" y="38" width="136" height="164" rx="14" class="nf-paper"/>
      <rect x="92" y="38" width="136" height="164" rx="14" fill="none" class="nf-stroke"/>
      <rect x="112" y="62" width="64" height="9" rx="4.5" class="nf-line"/>
      <rect x="112" y="84" width="96" height="7" rx="3.5" class="nf-line l2"/>
      <rect x="112" y="102" width="84" height="7" rx="3.5" class="nf-line l2"/>
      <rect x="112" y="120" width="58" height="7" rx="3.5" class="nf-line l2"/>
      <text x="160" y="178" text-anchor="middle" class="nf-404">404</text>
    </g>
    <g class="nf-lens">
      <circle cx="214" cy="150" r="30" class="nf-lens-glass"/>
      <circle cx="214" cy="150" r="30" fill="none" stroke="url(#nfg)" stroke-width="8"/>
      <path d="M236 172l26 26" stroke="url(#nfg)" stroke-width="10" stroke-linecap="round"/>
      <path d="M203 141a14 14 0 0 1 12-6" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>
      <path class="nf-q" d="M207 146a7 7 0 1 1 10 6c-2 1-3 2-3 4m0 5v.5" stroke="#e4572e" stroke-width="3.2" stroke-linecap="round" fill="none"/>
    </g>
  </g>
</svg>`,
  });

export default function notFound(app, _p, { title = 'Page not found', message = 'This page does not exist, or it is private.' } = {}) {
  setTitle(title);
  const main = shell(app, { narrow: true });
  main.append(
    h('div.nf',
      art(),
      h('span.nf-code', 'Error 404'),
      h('h1', null, title),
      h('p.muted', null, message),
      h('div.nf-actions',
        h('a.btn.btn-primary', { href: state.user ? '/dashboard' : '/' }, icon('back', 16), state.user ? 'Back to my notes' : 'Go home'),
        h('button.btn.btn-outline', { type: 'button', onclick: () => history.length > 1 ? history.back() : (location.href = '/') }, 'Go back'))
    )
  );
}
