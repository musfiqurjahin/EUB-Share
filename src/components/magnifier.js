/**
 * ============================================================================
 *  magnifier.js — a REAL magnifying glass for a piece of text
 * ============================================================================
 *  attachMagnifier(linkEl)
 *  Come near the element (a generous hover zone around it, PAD_X × PAD_Y) and an animated SVG magnifying
 *  glass pops in. From that moment the GLASS IS YOUR CURSOR: the normal mouse arrow is hidden, the glass follows
 *  the pointer smoothly, genuinely enlarges the text under it, stays active anywhere inside the zone and a click
 *  with it opens the link. Leave the zone and the glass shrinks away.
 *  The whole glass (lens + handle) is always kept inside the window, and its enlarged content stays centred on
 *  the text under the pointer even when the glass has to slide away from an edge.
 *
 *  Knobs: ZOOM (magnification), GLASS (lens diameter), PAD_X / PAD_Y (size of the hover zone).
 */
/**
 * HOW TO EXTEND — Use it on any text element: attachMagnifier(someElement). Everything else is derived from GLASS.
 */
const ZOOM = 2.4;
const GLASS = 60;                              // lens diameter (px)
const PAD_X = 46, PAD_Y = 30;                  // hover zone = the element's box grown by this many px on each side
const RING = GLASS / 2 + 2.5;                  // ring radius
const C = Math.round(RING + 6);                // lens centre inside the box (x and y)
const HANDLE_FROM = Math.round(RING * 0.707);  // handle start, measured from the centre along the diagonal
const HANDLE_LEN = 20;
const BOX = Math.ceil(C + HANDLE_FROM + HANDLE_LEN * 0.707 + 9); // box size so the handle fits completely
const EDGE = 6;                                // keep this many px between the glass box and the window edge
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const hs = C + HANDLE_FROM, he = C + HANDLE_FROM + Math.round(HANDLE_LEN * 0.707);
const SVG = `
<svg viewBox="0 0 ${BOX} ${BOX}" width="${BOX}" height="${BOX}" aria-hidden="true">
  <defs>
    <linearGradient id="mgRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" stop-color="#7c4dff"/></linearGradient>
    <radialGradient id="mgGlass" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".55" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".10"/></radialGradient>
    <clipPath id="mgClip"><circle cx="${C}" cy="${C}" r="${GLASS / 2}"/></clipPath>
  </defs>
  <g class="mag-handle">
    <line x1="${hs}" y1="${hs}" x2="${he}" y2="${he}" stroke="#1d1a16" stroke-opacity=".28" stroke-width="11" stroke-linecap="round" transform="translate(1.5 2)"/>
    <line x1="${hs}" y1="${hs}" x2="${he}" y2="${he}" stroke="url(#mgRing)" stroke-width="9.5" stroke-linecap="round"/>
    <line x1="${hs + 2}" y1="${hs + 2}" x2="${he - 2}" y2="${he - 2}" stroke="#fff" stroke-opacity=".35" stroke-width="2.2" stroke-linecap="round"/>
  </g>
  <circle cx="${C}" cy="${C}" r="${GLASS / 2}" fill="url(#mgGlass)"/>
  <g clip-path="url(#mgClip)"><rect class="mag-glint" x="-40" y="-6" width="14" height="${BOX + 12}" fill="#fff" opacity=".45" transform="skewX(-18)"/></g>
  <circle cx="${C}" cy="${C}" r="${RING}" fill="none" stroke="url(#mgRing)" stroke-width="5"/>
  <circle cx="${C}" cy="${C}" r="${RING}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="18 ${Math.round(2 * Math.PI * RING)}" class="mag-arc"/>
  <circle cx="${C}" cy="${C}" r="${GLASS / 2}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1"/>
</svg>`;

export function attachMagnifier(link) {
  let lens = null, clone = null;
  let target = { x: 0, y: 0 }, pos = { x: 0, y: 0 }, raf = 0, rect = null;
  const html = document.documentElement;

  /** Is the point inside the (enlarged) hover zone? */
  const inZone = (x, y) => {
    const r = link.getBoundingClientRect();
    return x >= r.left - PAD_X && x <= r.right + PAD_X && y >= r.top - PAD_Y && y <= r.bottom + PAD_Y;
  };
  /** Keep the whole glass (lens + handle) inside the window. */
  const clampPt = (p) => ({
    x: Math.min(Math.max(p.x, C + EDGE), innerWidth - (BOX - C) - EDGE),
    y: Math.min(Math.max(p.y, C + EDGE), innerHeight - (BOX - C) - EDGE),
  });

  const build = () => {
    rect = link.getBoundingClientRect();
    const cs = getComputedStyle(link);
    lens = document.createElement('div');
    lens.className = 'mag-lens';
    lens.style.cssText = `width:${BOX}px;height:${BOX}px;--mc:${C}px`;
    lens.innerHTML = `<div class="mag-glass" style="left:${C - GLASS / 2}px;top:${C - GLASS / 2}px;width:${GLASS}px;height:${GLASS}px"><div class="mag-inner"></div></div>${SVG}`;
    clone = document.createElement('span');
    clone.className = 'mag-clone';
    clone.textContent = link.textContent;
    Object.assign(clone.style, { fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform, width: rect.width + 'px', height: rect.height + 'px', lineHeight: rect.height + 'px' });
    lens.querySelector('.mag-inner').append(clone);
    document.body.append(lens);
    html.classList.add('mag-on'); // the glass replaces the mouse arrow
  };

  const draw = () => {
    if (!lens) return;
    // `pos` = the point under the pointer (smoothed). The enlarged text is ALWAYS centred on it, so the glass
    // really magnifies what you point at — even when the glass itself has to slide away from a window edge.
    const k = reduce() ? 1 : 0.32;
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;
    const at = clampPt(pos);
    lens.style.left = at.x - C + 'px';
    lens.style.top = at.y - C + 'px';
    clone.style.transform = `translate(${GLASS / 2 - (pos.x - rect.left) * ZOOM}px, ${GLASS / 2 - (pos.y - rect.top) * ZOOM}px) scale(${ZOOM})`;
    raf = Math.abs(target.x - pos.x) > 0.2 || Math.abs(target.y - pos.y) > 0.2 ? requestAnimationFrame(draw) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };

  const show = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    target = { x, y };
    if (lens) lens.classList.remove('out');
    else { build(); pos = { ...target }; }
    kick();
  };
  const hide = () => {
    if (!lens) return;
    const l = lens;
    lens = null; cancelAnimationFrame(raf); raf = 0;
    html.classList.remove('mag-on');
    l.classList.add('out');
    setTimeout(() => l.remove(), 170);
  };

  /* ---- the zone is watched on the whole document, so the glass keeps working while it (not the arrow) is the cursor ---- */
  const onMove = (e) => {
    if (!link.isConnected) return destroy(); // the page was re-rendered: this instance is stale
    if (inZone(e.clientX, e.clientY)) show(e.clientX, e.clientY);
    else hide();
  };
  const onClick = (e) => {
    // the glass is the cursor: a click anywhere inside the zone "clicks" the name
    if (lens && !link.contains(e.target) && inZone(e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); link.click(); }
  };
  const onFocus = () => { const r = link.getBoundingClientRect(); show(r.left + r.width / 2, r.top + r.height / 2); };
  const opts = { passive: true };
  document.addEventListener('pointermove', onMove, opts);
  document.addEventListener('pointerdown', onMove, opts);
  document.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') hide(); }, opts);
  document.addEventListener('pointercancel', hide, opts);
  document.documentElement.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('scroll', hide, opts);
  document.addEventListener('click', onClick, true);
  link.addEventListener('focus', onFocus);
  link.addEventListener('blur', hide);

  function destroy() {
    hide();
    document.removeEventListener('pointermove', onMove, opts);
    document.removeEventListener('pointerdown', onMove, opts);
    document.removeEventListener('pointercancel', hide, opts);
    document.documentElement.removeEventListener('mouseleave', hide);
    window.removeEventListener('blur', hide);
    window.removeEventListener('scroll', hide, opts);
    document.removeEventListener('click', onClick, true);
  }
  return link;
}
