/**
 * ============================================================================
 *  banner.js — the default EUB-CSE cover banner
 * ============================================================================
 *  Every profile that has no cover photo of its own gets this artwork.
 *  It is plain inline SVG (no image file), so it is crisp at any size and
 *  works in light & dark mode.
 *
 *  Change the TEXT       → src/config.js  (BANNER.title / BANNER.subtitle)
 *  Change the COLOURS    → the three gradient stops + accent (#ff8a5c) below
 *  Change the ANIMATIONS → search ".bn-" in src/style.css
 *
 *  The drawing is 1200×260 and is centre-cropped with "slice", so the
 *  important part (the wordmark) sits in the upper middle: it survives on phones
 *  (only the middle is visible) and stays clear of the avatar that overlaps the bottom-left.
 */
/**
 * HOW TO EXTEND — The SVG is built by markup(); `forImage` adds the attributes a standalone image needs (fonts, size).
 */
import { h } from '../lib/ui.js';
import { BANNER } from '../config.js';

let counter = 0; // gradient ids must be unique if two banners are on one page

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** The artwork as an SVG string. `forImage` = standalone file (for the previewer) instead of live DOM. */
function markup(n, forImage) {
  return `
<svg ${forImage ? 'xmlns="http://www.w3.org/2000/svg" width="1200" height="260" ' : ''}class="bn" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <!-- background: deep brown → burnt orange -->
    <linearGradient id="bg${n}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#150e08"/><stop offset=".55" stop-color="#3b1708"/><stop offset="1" stop-color="#b13a14"/>
    </linearGradient>
    <!-- soft light behind the wordmark -->
    <radialGradient id="gl${n}" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ff8a5c" stop-opacity=".5"/><stop offset="1" stop-color="#ff8a5c" stop-opacity="0"/>
    </radialGradient>
    <!-- fine dot grid -->
    <pattern id="dt${n}" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#fff" opacity=".16"/></pattern>
    <!-- wordmark fill -->
    <linearGradient id="tx${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffd9c9"/></linearGradient>
  </defs>

  <rect width="1200" height="260" fill="url(#bg${n})"/>
  <rect width="1200" height="260" fill="url(#dt${n})"/>
  <circle class="bn-glow" cx="600" cy="104" r="250" fill="url(#gl${n})"/>

  <!-- circuit traces (animated dashes flow along them) -->
  <g class="bn-traces" fill="none" stroke="#ff8a5c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="8 12" opacity=".75">
    <path d="M0 62 H150 L186 98 H300 L322 120 H388"/>
    <path d="M0 196 H120 L160 156 H260 L286 130 H350"/>
    <path d="M1200 62 H1050 L1014 98 H900 L878 120 H812"/>
    <path d="M1200 196 H1080 L1040 156 H940 L914 130 H850"/>
  </g>
  <!-- solder pads at the trace ends -->
  <g fill="#ff8a5c"><circle cx="388" cy="120" r="5"/><circle cx="350" cy="130" r="5"/><circle cx="812" cy="120" r="5"/><circle cx="850" cy="130" r="5"/></g>

  <!-- floating code glyphs -->
  <g class="bn-glyphs" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="700" fill="#fff" opacity=".22">
    <text class="g1" x="86" y="46" font-size="26">&lt;/&gt;</text>
    <text class="g2" x="230" y="236" font-size="22">{ }</text>
    <text class="g3" x="1040" y="48" font-size="24">01</text>
    <text class="g4" x="940" y="238" font-size="26">&lt;/&gt;</text>
    <text class="g5" x="470" y="40" font-size="18">;</text>
    <text class="g6" x="720" y="240" font-size="20">( )</text>
  </g>

  <!-- wordmark -->
  <g text-anchor="middle">
    <text class="bn-title" x="600" y="108" fill="url(#tx${n})" font-family="Fraunces, Georgia, 'Times New Roman', serif" font-size="92" font-weight="700" letter-spacing="2">${esc(BANNER.title)}</text>
    <rect class="bn-rule" x="540" y="126" width="120" height="4" rx="2" fill="#ff8a5c"/>
    <text class="bn-sub" x="600" y="156" font-family="'DM Sans', Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="6.3" fill="#ffd9c9" opacity=".92">${esc(BANNER.subtitle)}</text>
  </g>
</svg>`;
}

/** Live (animated) banner element. */
export function defaultBanner() {
  return h('div.banner-art', { html: markup(++counter, false) });
}

/** The banner as a standalone image URL — used by the full-screen previewer. */
export const bannerDataUrl = () => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup(++counter, true).trim());
