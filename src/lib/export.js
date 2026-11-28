/**
 * ============================================================================
 *  export.js — Download menu on a note: PDF (print dialog), Word (.docx), plain text.
 *  Word export is built with the "docx" library, loaded only when needed.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — PDF = hidden iframe + print (zero page margin hides the browser header/footer); Word = docx library; Text = plain.
 * The note TITLE is deliberately not written into any of them (it only names the file).
 * TO SUPPORT A NEW BLOCK IN WORD: add a branch in blocks() inside exportDocx().
 */
import proseCss from '../prose.css?raw';
import { downloadBlob } from './clipboard.js';
import { htmlToText } from './text.js';
import { dataUrlToBytes, imageSize, toPngBlob } from './image.js';

export const fileSafe = (s) =>
  (s || 'note').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'note';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FONTS =
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap';

/** A self-contained page that contains ONLY the note: title + content. */
export function standalone(title, html, { print = false } = {}) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="${FONTS}">
<style>
${proseCss}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#fff;color:#1f2328}
.doc{${print ? 'max-width:none;margin:0;padding:0' : 'max-width:820px;margin:0 auto;padding:48px 24px 64px'}}
.doc-title{font-family:'Fraunces','Noto Sans Bengali',Georgia,serif;font-size:2em;font-weight:700;line-height:1.2;letter-spacing:-.03em;margin:0 0 .7em;overflow-wrap:anywhere}
/* PDF: a zero page margin removes the browser's own header/footer (date, small title, link, page URL),
   so the page looks like a clean document. The real margins come from the repeating spacer rows below. */
@page{size:A4;margin:0}
/* A4 = 210 × 297 mm.  Margins: 20 mm left/right (td.pad), 18 mm top/bottom (.sp) on EVERY page.
   NOTE: the selector is .pg td.pad (not just .pad) so it beats the generic .pg td padding rule. */
.pg{width:100%;border-collapse:collapse;table-layout:fixed}
.pg td{padding:0;border:0}
.pg td.pad{padding:0 20mm}
.sp{height:18mm}
.pg .prose{font-size:11.5pt;line-height:1.65;overflow-wrap:anywhere}
@media print{
  .prose tr{break-inside:avoid}
  .prose img{max-height:240mm;break-inside:avoid}
  .prose h1,.prose h2,.prose h3{break-after:avoid}
  .prose blockquote,.prose li{break-inside:avoid}
}
</style></head>
<body>${print
    ? `<table class="pg"><thead><tr><td><div class="sp"></div></td></tr></thead><tbody><tr><td class="pad"><article class="doc"><div class="prose">${html}</div></article></td></tr></tbody><tfoot><tr><td><div class="sp"></div></td></tr></tfoot></table>`
    : `<article class="doc"><div class="prose">${html}</div></article>`}</body></html>`;
}

/* ------------------------------------------------------------------ HTML / TXT */

export function exportTxt(title, html) {
  const text = `${htmlToText(html)}\n`; // no title line — it only names the file
  downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${fileSafe(title)}.txt`);
}

/* ------------------------------------------------------------------ PDF */
/**
 * PDF uses the browser's own print engine on a hidden frame that contains only the note.
 * That gives real, selectable text, correct page breaks and every language (including Bangla).
 * In the dialog choose "Save as PDF".
 */
export async function exportPdf(title, html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(frame);
  await new Promise((resolve) => {
    frame.onload = resolve;
    frame.srcdoc = standalone(title, html, { print: true });
  });
  const doc = frame.contentDocument;
  await Promise.race([
    Promise.all([doc.fonts?.ready, ...[...doc.images].map((i) => i.decode().catch(() => {}))]),
    new Promise((r) => setTimeout(r, 3500)),
  ]);

  const prev = document.title;
  document.title = fileSafe(title); // browsers use this as the suggested PDF file name
  const cleanup = () => {
    document.title = prev;
    setTimeout(() => frame.remove(), 500);
  };
  frame.contentWindow.addEventListener('afterprint', cleanup, { once: true });
  setTimeout(cleanup, 120000);
  frame.contentWindow.focus();
  frame.contentWindow.print();
}

/* ------------------------------------------------------------------ DOCX */

const rgbToHex = (c) => {
  if (!c) return null;
  c = c.trim().toLowerCase();
  let m = c.match(/^#([0-9a-f]{6})$/);
  if (m) return m[1].toUpperCase();
  m = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (m) return (m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
  m = c.match(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (m) return [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
  return null;
};

export async function exportDocx(title, html) {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, TextRun, ImageRun, ExternalHyperlink, HeadingLevel, AlignmentType, LevelFormat, BorderStyle, ShadingType, Table, TableRow, TableCell, WidthType, PageBreak } = docx;
  const root = new DOMParser().parseFromString(html, 'text/html').body;
  const MAX_W = 640; // px, printable width of A4 with 2 cm margins

  const numbering = [
    {
      reference: 'bullets',
      levels: [0, 1, 2, 3, 4].map((i) => ({
        level: i, format: LevelFormat.BULLET, text: ['•', '◦', '▪', '•', '◦'][i], alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540 + i * 540, hanging: 270 } } },
      })),
    },
  ];
  let olCount = 0;
  const newOrdered = () => {
    const reference = `ol-${++olCount}`;
    const fmts = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN, LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER];
    numbering.push({
      reference,
      levels: fmts.map((format, i) => ({
        level: i, format, text: `%${i + 1}.`, alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540 + i * 540, hanging: 360 } } },
      })),
    });
    return reference;
  };

  const alignOf = (el) => {
    const a = (el.style?.textAlign || el.getAttribute?.('data-align') || '').toLowerCase();
    return { center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED, left: AlignmentType.LEFT }[a];
  };

  function applyStyle(style, ctx) {
    if (!style) return;
    if (style.color) ctx.color = rgbToHex(style.color) || ctx.color;
    if (style.backgroundColor) ctx.highlight = rgbToHex(style.backgroundColor) || ctx.highlight;
    if (style.fontFamily) ctx.font = style.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    if (style.fontSize && /px$/.test(style.fontSize)) ctx.size = Math.round(parseFloat(style.fontSize) * 1.5);
    if (style.fontWeight === 'bold' || Number(style.fontWeight) >= 600) ctx.bold = true;
    if (style.fontStyle === 'italic') ctx.italics = true;
    if ((style.textDecoration || '').includes('underline')) ctx.underline = true;
  }

  const runProps = (ctx) => ({
    bold: ctx.bold, italics: ctx.italics, strike: ctx.strike,
    underline: ctx.underline || ctx.link ? {} : undefined,
    color: ctx.link ? '0563C1' : ctx.color,
    font: ctx.font, size: ctx.size,
    subScript: ctx.sub, superScript: ctx.sup,
    shading: ctx.highlight ? { type: ShadingType.CLEAR, fill: ctx.highlight, color: 'auto' } : undefined,
  });

  async function imageRun(img) {
    const src = img.getAttribute('src');
    if (!src) return null;
    try {
      let data, type;
      const mime = src.match(/^data:image\/([a-z+]+)/i)?.[1]?.toLowerCase();
      if (mime === 'jpeg' || mime === 'jpg') [type, data] = ['jpg', await dataUrlToBytes(src)];
      else if (mime === 'png' || mime === 'gif') [type, data] = [mime, await dataUrlToBytes(src)];
      else [type, data] = ['png', new Uint8Array(await (await toPngBlob(src)).arrayBuffer())];
      const { width, height } = await imageSize(src);
      const pct = parseFloat(img.style.width);
      const w = Math.min(MAX_W, img.style.width?.endsWith('%') ? (pct / 100) * MAX_W : width);
      return new ImageRun({ type, data, transformation: { width: Math.round(w), height: Math.round((w * height) / width) } });
    } catch {
      return null;
    }
  }

  async function inline(node, ctx = {}) {
    const out = [];
    for (const c of node.childNodes) {
      if (c.nodeType === 3) {
        if (c.textContent) out.push(new TextRun({ text: c.textContent.replace(/\n/g, ' '), ...runProps(ctx) }));
        continue;
      }
      if (c.nodeType !== 1) continue;
      const t = c.tagName;
      if (t === 'BR') { out.push(new TextRun({ break: 1 })); continue; }
      if (t === 'IMG') { const r = await imageRun(c); if (r) out.push(r); continue; }
      if (t === 'INPUT' || t === 'LABEL') continue;
      const next = { ...ctx };
      if (t === 'STRONG' || t === 'B') next.bold = true;
      if (t === 'EM' || t === 'I') next.italics = true;
      if (t === 'U') next.underline = true;
      if (t === 'S' || t === 'STRIKE') next.strike = true;
      if (t === 'SUB') next.sub = true;
      if (t === 'SUP') next.sup = true;
      if (t === 'MARK') next.highlight = rgbToHex(c.getAttribute('data-color')) || rgbToHex(c.style.backgroundColor) || 'FFF3A3';
      applyStyle(c.style, next);
      if (t === 'A' && /^(https?:|mailto:)/i.test(c.getAttribute('href') || '')) {
        out.push(new ExternalHyperlink({ link: c.getAttribute('href'), children: await inline(c, { ...next, link: true }) }));
      } else out.push(...(await inline(c, next)));
    }
    return out;
  }

  const para = (children, el, extra = {}) =>
    new Paragraph({ children, alignment: el ? alignOf(el) : undefined, spacing: { after: 140, line: 300 }, ...extra });

  async function list(el, depth) {
    const ordered = el.tagName === 'OL';
    const task = el.getAttribute('data-type') === 'taskList';
    const reference = ordered ? newOrdered() : 'bullets';
    const out = [];
    for (const li of el.children) {
      if (li.tagName !== 'LI') continue;
      const checked = li.getAttribute('data-checked') === 'true';
      let first = true;
      for (const c of li.children) {
        if (c.tagName === 'LABEL') continue;
        const items = c.tagName === 'DIV' ? [...c.children] : [c];
        for (const p of items) {
          if (p.tagName === 'UL' || p.tagName === 'OL') { out.push(...(await list(p, depth + 1))); continue; }
          const kids = await inline(p);
          if (task && first) kids.unshift(new TextRun({ text: checked ? '☑ ' : '☐ ' }));
          out.push(
            new Paragraph({
              children: kids, alignment: alignOf(p), spacing: { after: 80, line: 290 },
              numbering: !task && first ? { reference, level: Math.min(depth, 4) } : undefined,
              indent: task || !first ? { left: 540 * (depth + 1) } : undefined,
            })
          );
          first = false;
        }
      }
    }
    return out;
  }

  /** HTML table → Word table (header shading, cell colours, merged cells, light grid). */
  async function table(el) {
    const line = { style: BorderStyle.SINGLE, size: 4, color: 'D8DEE4' };
    const rows = [];
    for (const tr of el.querySelectorAll('tr')) {
      const cells = [];
      for (const c of tr.children) {
        if (!/^T[DH]$/.test(c.tagName)) continue;
        const head = c.tagName === 'TH';
        let kids = await blocks(c, { ctx: head ? { bold: true } : {} });
        if (!kids.length) kids = [new Paragraph({ children: [] })];
        const fill = rgbToHex(c.style.backgroundColor) || (head ? 'FBE9E1' : undefined);
        cells.push(new TableCell({
          children: kids,
          columnSpan: parseInt(c.getAttribute('colspan') || '1', 10),
          rowSpan: parseInt(c.getAttribute('rowspan') || '1', 10),
          shading: fill ? { type: ShadingType.CLEAR, fill, color: 'auto' } : undefined,
          margins: { top: 70, bottom: 70, left: 120, right: 120 },
        }));
      }
      if (cells.length) rows.push(new TableRow({ children: cells }));
    }
    return new Table({
      rows, width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
    });
  }

  async function blocks(parent, o = {}) {
    const out = [];
    const quote = o.quote ? { border: { left: { style: BorderStyle.SINGLE, size: 18, color: '0F766E', space: 10 } }, indent: { left: 360 } } : {};
    for (const el of parent.children) {
      const t = el.tagName;
      if (t === 'P') out.push(para(await inline(el, o.ctx || {}), el, quote));
      else if (/^H[1-4]$/.test(t)) {
        const lvl = { H1: HeadingLevel.HEADING_1, H2: HeadingLevel.HEADING_2, H3: HeadingLevel.HEADING_3, H4: HeadingLevel.HEADING_4 }[t];
        out.push(new Paragraph({ heading: lvl, children: await inline(el), alignment: alignOf(el), spacing: { before: 240, after: 120 } }));
      } else if (t === 'UL' || t === 'OL') out.push(...(await list(el, 0)));
      else if (t === 'BLOCKQUOTE') out.push(...(await blocks(el, { quote: true })));
      else if (t === 'HR') out.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BBBBBB', space: 1 } }, spacing: { after: 160 } }));
      else if (t === 'IMG') { const r = await imageRun(el); if (r) out.push(para([r], el, quote)); }
      else if (t === 'TABLE') out.push(await table(el), new Paragraph({ spacing: { after: 120 }, children: [] }));
      else if (t === 'DIV' && el.hasAttribute('data-page-break')) out.push(new Paragraph({ children: [new PageBreak()] })); // real page break in Word
      else if (t === 'DIV') out.push(...(await blocks(el, o)));
    }
    return out;
  }

  let body = await blocks(root);
  if (!body.length && root.textContent.trim()) body = [para(await inline(root))];

  const doc = new Document({
    creator: 'EUB Notes',
    title,
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    numbering: { config: numbering },
    sections: [
      {
        properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        children: body, // the note title is NOT written into the document (it only names the file)
      },
    ],
  });
  downloadBlob(await Packer.toBlob(doc), `${fileSafe(title)}.docx`);
}
