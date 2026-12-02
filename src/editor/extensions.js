/**
 * ============================================================================
 *  extensions.js — which formatting the editor understands (TipTap extensions).
 *  Add an extension here → then add a button for it in toolbar.js.
 *  SizedImage = image with saved width (25–100 %) and alignment.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — Whatever the editor can produce must also be allowed by lib/sanitize.js, supported in lib/text.js and lib/export.js.
 */
import { Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import FontFamily from '@tiptap/extension-font-family';
import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { createImageView } from './imageView.js';
import { imageSlotPlugin } from './imageSlot.js';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';

/** font-size on the textStyle mark (not shipped with Tiptap v2). */
const FontSize = Extension.create({
  name: 'fontSize',
  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => el.style.fontSize || null,
            renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontSize: (size) => ({ chain }) => chain().setMark('textStyle', { fontSize: size }).removeEmptyTextStyle().run(),
      unsetFontSize: () => ({ chain }) => chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

/**
 * FONT SIZE SHORTCUTS — like Google Docs:  Ctrl+Shift+>  (or Ctrl+Shift+.)  = bigger,  Ctrl+Shift+<  (or Ctrl+Shift+,) = smaller.
 * Every piece of selected text steps on its OWN (a 12 pt word becomes 14, an 18 pt word next to it becomes 20), so mixed
 * sizes keep their differences. With no selection it sets the size for what you type next.
 */
export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 30, 36, 48, 60, 72, 96];
const nextSize = (cur, dir) => {
  const c = Math.round(cur);
  if (dir > 0) return FONT_SIZES.find((s) => s > c) ?? Math.min(200, c + 12);
  return [...FONT_SIZES].reverse().find((s) => s < c) ?? Math.max(6, c - 1);
};
export function stepFontSize(editor, dir) {
  const { state, view } = editor;
  const { from, to, empty } = state.selection;
  const markType = state.schema.marks.textStyle;
  if (!markType) return false;
  /** The size text really has right now (explicit mark, else what the page renders: headings are bigger, etc.). */
  const domSize = (pos) => {
    try {
      const n = view.domAtPos(pos).node;
      return parseFloat(getComputedStyle(n.nodeType === 3 ? n.parentElement : n).fontSize) || 16;
    } catch { return 16; }
  };
  if (empty) {
    const cur = parseFloat(editor.getAttributes('textStyle').fontSize) || domSize(from);
    return editor.chain().setFontSize(`${nextSize(cur, dir)}px`).run();
  }
  const tr = state.tr;
  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return;
    const a = Math.max(from, pos), b = Math.min(to, pos + node.nodeSize);
    const m = node.marks.find((x) => x.type === markType);
    const cur = parseFloat(m?.attrs.fontSize) || domSize(a);
    tr.addMark(a, b, markType.create({ ...(m?.attrs || {}), fontSize: `${nextSize(cur, dir)}px` })); // keeps colour / font of the run
    changed = true;
  });
  if (changed) view.dispatch(tr);
  return changed;
}
export const FontSizeKeys = Extension.create({
  name: 'fontSizeKeys',
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [new Plugin({
      props: {
        handleKeyDown(_view, e) {
          if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey) return false;
          const up = e.code === 'Period' || e.key === '>' || e.key === '.';
          const down = e.code === 'Comma' || e.key === '<' || e.key === ',';
          if (!up && !down) return false;
          e.preventDefault();
          stepFontSize(editor, up ? 1 : -1);
          return true;
        },
      },
    })];
  },
});

/**
 * PAGE BREAK — a block marker. In the editor it shows as a dashed "Page break" line;
 * in PDF / print it really starts a new A4 page; in Word it becomes a real page break.
 * Insert with the toolbar button or Ctrl/Cmd + Enter.  (CSS: .page-break in prose.css)
 */
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: 'div[data-page-break]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-page-break': '', class: 'page-break' })],
  addCommands() {
    return { setPageBreak: () => ({ chain }) => chain().insertContent([{ type: this.name }, { type: 'paragraph' }]).run() };
  },
  addKeyboardShortcuts() {
    return { 'Mod-Enter': () => this.editor.commands.setPageBreak() };
  },
});

/**
 * Tables: resizable columns, header row, merge/split cells and a per-cell
 * background colour (the extra `backgroundColor` attribute below).
 * The toolbar for them is in toolbar.js ("table row" that appears inside a table).
 */
const cellColor = {
  backgroundColor: {
    default: null,
    parseHTML: (el) => el.style.backgroundColor || null,
    renderHTML: (a) => (a.backgroundColor ? { style: `background-color: ${a.backgroundColor}` } : {}),
  },
};
export const ColoredCell = TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...cellColor }; } });
export const ColoredHeader = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...cellColor }; } });

/** rgb(1, 2, 3) → #010203 (so saved colours are always hex). */
const toHex = (c) => {
  const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(c || '');
  return m ? '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('') : c || null;
};

/**
 * Image — Google-Docs style: saved width (% of the page), alignment, text wrapping, border (width/style/colour) and corner radius.
 * In the editor it uses a custom node view (imageView.js) with resize handles + a floating bar.
 * Click an image to select it; drag it between any two blocks (a dashed preview shows the space it will take). Left/right drops
 * let the text wrap around it. Images never overlap text.
 */
export const SizedImage = Image.extend({
  draggable: false, // moving is done by imageView.js (drag with a live "drop here" preview), not by the browser's drag & drop
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: '50%',
        parseHTML: (el) => el.style.width || el.getAttribute('width') || null,
        renderHTML: (a) => (a.width ? { style: `width: ${a.width}` } : {}),
      },
      align: {
        default: 'left',
        parseHTML: (el) => el.getAttribute('data-align') || 'left',
        renderHTML: (a) => ({ 'data-align': a.align || 'left' }),
      },
      // null = never touched → the site's classic look (2px ink border, 8px corners); 0 = "no border" chosen on purpose
      borderWidth: {
        default: null,
        parseHTML: (el) => (el.style.borderWidth ? parseInt(el.style.borderWidth, 10) || 0 : null),
        // the three border parts are written together as one style fragment
        renderHTML: (a) => (a.borderWidth === 0 ? { style: 'border-width: 0px' } : a.borderWidth > 0 ? { style: `border-width: ${a.borderWidth}px; border-style: ${a.borderStyle || 'solid'}; border-color: ${a.borderColor || '#1d1a16'}` } : {}),
      },
      // wrap = OPT-IN (bar / toolbar button): the text flows around the image. By default left/right images sit on their own line and the text stays below.
      wrap: {
        default: false,
        parseHTML: (el) => el.hasAttribute('data-textwrap'),
        renderHTML: (a) => (a.wrap && a.align !== 'center' ? { 'data-textwrap': '' } : {}),
      },
      // title shown under the image (data-caption on the <img>; the note page renders it as a caption)
      caption: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-caption') || '',
        renderHTML: (a) => (a.caption ? { 'data-caption': a.caption } : {}),
      },
      borderStyle: { default: 'solid', parseHTML: (el) => el.style.borderStyle || 'solid', renderHTML: () => ({}) },
      borderColor: { default: '#1d1a16', parseHTML: (el) => toHex(el.style.borderColor) || '#1d1a16', renderHTML: () => ({}) },
      radius: {
        default: null,
        parseHTML: (el) => (el.style.borderRadius ? parseInt(el.style.borderRadius, 10) || 0 : null),
        renderHTML: (a) => (a.radius != null ? { style: `border-radius: ${a.radius}px` } : {}),
      },
    };
  },
  addNodeView() {
    return ({ node, getPos, editor }) => createImageView(node, getPos, editor);
  },
  addProseMirrorPlugins() {
    return [imageSlotPlugin()]; // the dashed "drop here" preview while dragging an image
  },
});

export const buildExtensions = () => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
  Underline,
  TextStyle,
  Color,
  FontFamily,
  Subscript,
  PageBreak,
  Table.configure({ resizable: true, lastColumnResizable: false, HTMLAttributes: { class: 'eub-table' } }),
  TableRow,
  ColoredHeader,
  ColoredCell,
  Superscript,
  FontSize,
  FontSizeKeys,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank', class: null } }),
  SizedImage.configure({ allowBase64: true, inline: false }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: 'Start writing… paste or add photos, they are saved inside the note.' }),
];
