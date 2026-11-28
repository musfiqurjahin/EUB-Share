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

/** Image with a saved width (% of the page) and alignment. */
export const SizedImage = Image.extend({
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
    };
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
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank', class: null } }),
  SizedImage.configure({ allowBase64: true, inline: false }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: 'Start writing… paste or add photos, they are saved inside the note.' }),
];
