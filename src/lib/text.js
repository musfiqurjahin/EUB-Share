/**
 * ============================================================================
 *  text.js — turns note HTML into clean plain text
 *  (used by "Copy", the .txt export and per-block copy).
 * ============================================================================
 */
/**
 * HOW TO EXTEND — Used by copy/download-as-text. Add a case in blocks() when you introduce a new block type.
 */
/** HTML → clean plain text (used for "Copy text" and .txt export). */

const inlineText = (node) => {
  let s = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3) s += c.textContent;
    else if (c.nodeType === 1) {
      const t = c.tagName;
      if (t === 'BR') s += '\n';
      else if (t === 'IMG' || t === 'INPUT' || t === 'LABEL' || c.classList?.contains('copy-chip') || c.classList?.contains('img-actions')) continue;
      else s += inlineText(c);
    }
  }
  return s;
};

function listLines(list, depth) {
  const ordered = list.tagName === 'OL';
  const task = list.getAttribute('data-type') === 'taskList';
  const lines = [];
  let n = parseInt(list.getAttribute('start') || '1', 10);
  for (const li of list.children) {
    if (li.tagName !== 'LI') continue;
    const marker = task ? (li.getAttribute('data-checked') === 'true' ? '[x]' : '[ ]') : ordered ? `${n++}.` : '•';
    const parts = [];
    const nested = [];
    for (const c of li.children) {
      if (c.tagName === 'UL' || c.tagName === 'OL') nested.push(...listLines(c, depth + 1));
      else if (c.tagName !== 'LABEL') {
        const sub = [...c.children].find((x) => x.tagName === 'UL' || x.tagName === 'OL');
        if (sub) {
          parts.push(inlineText(c.cloneNode(true)).trim());
          nested.push(...listLines(sub, depth + 1));
        } else parts.push(inlineText(c).trim());
      }
    }
    lines.push('  '.repeat(depth) + marker + ' ' + parts.filter(Boolean).join(' '), ...nested);
  }
  return lines;
}

/** A table becomes tab-separated lines (pastes straight into Excel / Sheets / Word). */
export function tableToText(table) {
  return [...table.querySelectorAll('tr')]
    .map((tr) => [...tr.children].filter((c) => /^T[DH]$/.test(c.tagName)).map((c) => inlineText(c).replace(/\s+/g, ' ').trim()).join('\t'))
    .join('\n');
}

function blocks(parent) {
  const out = [];
  for (const el of parent.childNodes) {
    if (el.nodeType === 3) {
      if (el.textContent.trim()) out.push(el.textContent.trim());
      continue;
    }
    if (el.nodeType !== 1) continue;
    const t = el.tagName;
    if (t === 'UL' || t === 'OL') out.push(listLines(el, 0).join('\n'));
    else if (t === 'BLOCKQUOTE') out.push(blocks(el).join('\n\n').split('\n').map((l) => '> ' + l).join('\n'));
    else if (t === 'HR') out.push('—————');
    else if (t === 'TABLE') out.push(tableToText(el));
    else if (t === 'IMG') continue;
    else if (t === 'DIV') out.push(...blocks(el));
    else {
      const text = inlineText(el).replace(/ /g, ' ').trim();
      if (text) out.push(text);
    }
  }
  return out;
}

export function htmlToText(input) {
  const root = typeof input === 'string' ? new DOMParser().parseFromString(input, 'text/html').body : input;
  return blocks(root).join('\n\n').trim();
}

export const blockToText = (el) => htmlToText({ childNodes: [el] });
