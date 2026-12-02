/**
 * ============================================================================
 *  footer.js — site footer (copyright + credit)
 * ============================================================================
 *  siteFooter() returns the <footer> shown at the bottom of every page that
 *  uses shell() (navbar.js) and on the login page.
 *  Change the wording / name in BRAND (src/config.js) — nothing to edit here.
 *  Styling: ".site-footer" in src/style.css.
 */
/**
 * HOW TO EXTEND — Add links/icons by adding more h(...) children below.
 */
import { h } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { BRAND } from '../config.js';
import { attachMagnifier } from './magnifier.js';

export function siteFooter() {
  return h('footer.site-footer',
    h('span.sf-copy', `© ${new Date().getFullYear()} ${BRAND.copyright}. All rights reserved.`),
    h('span.sf-dev', icon('code', 13), 'Developed by ',
      // the name is a link: it opens a web search (new tab) for BRAND.developerSearch
attachMagnifier(h('a.sf-link', { href: 'https://www.google.com/search?q=' + encodeURIComponent(BRAND.developerSearch), target: '_blank', rel: 'noopener noreferrer', title: `Search “${BRAND.developerSearch}”` }, BRAND.developer)))); // second line, under the copyright
}
