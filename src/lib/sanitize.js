/**
 * ============================================================================
 *  sanitize.js — makes note HTML safe (DOMPurify + an allow-list).
 *  Runs when a note is loaded and before it is shown, so pasted/injected
 *  scripts can never execute. To allow another tag/style, add it to the lists below.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — SECURITY: every note is cleaned with this allow-list before display/export. When you add an editor feature that
 * produces a new tag/attribute/style (tables did), allow it here or it will silently disappear.
 */
import DOMPurify from 'dompurify';

/**
 * Notes are stored as HTML in Firestore. Anyone can write to Firestore through the
 * REST API, so every note is sanitized again before it is rendered — never trust stored HTML.
 */

const ALLOWED_STYLE = new Set([
  'color', 'background-color', 'font-family', 'font-size', 'text-align', 'font-weight', 'font-style',
  'text-decoration', 'width', 'min-width',
]);

function cleanStyle(style) {
  return style
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .filter((d) => {
      const i = d.indexOf(':');
      if (i < 0) return false;
      const prop = d.slice(0, i).trim().toLowerCase();
      const val = d.slice(i + 1).trim().toLowerCase();
      if (!ALLOWED_STYLE.has(prop)) return false;
      if (/url\(|expression|javascript:|@import|\\/.test(val)) return false;
      if (prop === 'width' || prop === 'min-width') return /^\d{1,3}(\.\d+)?%$|^\d{1,4}px$/.test(val);
      return true;
    })
    .join('; ');
}

let ready = false;
function setup() {
  if (ready) return;
  ready = true;
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (data.attrName === 'style') {
      data.attrValue = cleanStyle(data.attrValue);
      if (!data.attrValue) data.keepAttr = false;
    }
  });
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer nofollow');
    }
    if (node.tagName === 'INPUT') {
      node.setAttribute('disabled', '');
      node.setAttribute('type', 'checkbox');
    }
  });
}

export function sanitizeNoteHtml(html) {
  setup();
  return DOMPurify.sanitize(html || '', {
    ALLOWED_TAGS: [
      'p', 'br', 'h1', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'span', 'a', 'ul', 'ol',
      'li', 'blockquote', 'hr', 'img', 'label', 'input', 'div', 'sub', 'sup', 'code', 'pre',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col',
    ],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'style', 'data-type', 'data-align', 'data-checked', 'checked', 'type', 'start', 'colspan', 'rowspan', 'data-color', 'data-colwidth', 'data-page-break', 'class'],
    ALLOW_DATA_ATTR: false,
  });
}
