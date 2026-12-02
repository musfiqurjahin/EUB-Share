/**
 * ============================================================================
 *  toolbar.js — the formatting toolbar above the editor.
 *  Each button = btn(icon, tooltip, action, isActive). Add one by copying a line in `row`.
 *  Every format can be switched off: toggle buttons by clicking again, colour /
 *  highlight / size / font via their "remove" option, and the eraser clears everything.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — Rows: main toolbar → `row`; image options → `imgRow` (shown when an image is selected); table options → `tblRow`
 * (shown inside a table). refresh() keeps active/disabled states in sync after every editor transaction.
 */
import { h, promptDialog, onOutside } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { FONT_SIZES } from './extensions.js';

const COLORS = ['#1c1b19', '#6b665c', '#b42318', '#c2410c', '#a16207', '#15803d', '#0f766e', '#1d4ed8', '#6d28d9', '#be185d'];
const MARKS = ['#fde68a', '#fecaca', '#fed7aa', '#bbf7d0', '#bae6fd', '#e9d5ff', '#fbcfe8', '#e5e7eb'];
const CELL_COLORS = ['#ffffff', '#fde68a', '#fecaca', '#fed7aa', '#bbf7d0', '#bae6fd', '#e9d5ff', '#fbcfe8', '#e5e7eb', '#cbd5e1'];
const SIZES = FONT_SIZES.map(String); // same steps as the Ctrl+Shift+> / < shortcuts
const FONTS = [
  ['Default', ''],
  ['Sans', 'DM Sans, Noto Sans Bengali, sans-serif'],
  ['Serif', 'Georgia, Noto Sans Bengali, serif'],
  ['Mono', 'ui-monospace, Menlo, Consolas, monospace'],
  ['Handwriting', 'Segoe Print, Bradley Hand, cursive'],
];
const IMG_BORDER_COLORS = ['#1d1a16', '#ffffff', '#e11d48', '#f59e0b', '#16a34a', '#2563eb', '#7c3aed', '#64748b'];
const IMG_SIZES = [['25%', 'S'], ['50%', 'M'], ['75%', 'L'], ['100%', 'Full']];

/**
 * Rich-text toolbar. Every format can be switched off again:
 *  - toggle buttons (bold, list, quote …) → click again to remove
 *  - colour / highlight / size / font / style → "Reset" or the first option removes it
 *  - ⌫ "Clear formatting" removes all inline formatting from the selection
 * Returns { el, refresh }.
 */
export function createToolbar(editor, { pickImages }) {
  const items = [];
  const chain = () => editor.chain().focus();
  const btn = (ic, title, run, isActive, isDisabled) => {
    const el = h('button.tb-btn', { type: 'button', title, 'aria-label': title, onmousedown: (e) => e.preventDefault(), onclick: run }, icon(ic, 17));
    items.push({ el, isActive, isDisabled });
    return el;
  };

  const styleSel = h('select.tb-select', { 'aria-label': 'Text style', title: 'Text style', onchange: (e) => (e.target.value === 'p' ? chain().setParagraph().run() : chain().setHeading({ level: +e.target.value }).run()) },
    h('option', { value: 'p' }, 'Normal'), h('option', { value: '1' }, 'Title'), h('option', { value: '2' }, 'Heading'), h('option', { value: '3' }, 'Subheading'));
  const sizeSel = h('select.tb-select', { 'aria-label': 'Font size', title: 'Font size — shortcuts: Ctrl+Shift+> bigger, Ctrl+Shift+< smaller', onchange: (e) => (e.target.value ? chain().setFontSize(e.target.value + 'px').run() : chain().unsetFontSize().run()) },
    h('option', { value: '' }, 'Size'), ...SIZES.map((s) => h('option', { value: s }, s)));
  const fontSel = h('select.tb-select', { 'aria-label': 'Font', title: 'Font', onchange: (e) => (e.target.value ? chain().setFontFamily(e.target.value).run() : chain().unsetFontFamily().run()) },
    ...FONTS.map(([label, v]) => h('option', { value: v }, label)));

  const palette = (ic, title, colors, apply, reset, current) => {
    const wrap = h('div.pop-wrap');
    const swatch = h('span.swatch');
    const b = h('button.tb-btn', { type: 'button', title, 'aria-label': title, onmousedown: (e) => e.preventDefault() }, icon(ic, 17), swatch);
    let pop = null;
    const close = () => (pop?.remove(), (pop = null));
    b.addEventListener('click', () => {
      if (pop) return close();
      pop = h('div.color-pop',
        h('div.color-grid', colors.map((c) => h('button.color-dot', { type: 'button', style: `background:${c}`, 'aria-label': c, onmousedown: (e) => e.preventDefault(), onclick: () => (apply(c), close()) }))),
        h('button.btn.btn-outline.btn-sm.btn-block', { type: 'button', onmousedown: (e) => e.preventDefault(), onclick: () => (reset(), close()) }, icon('eraser', 14), 'Remove ' + title.toLowerCase()));
      wrap.append(pop);
      onOutside(wrap, close);
    });
    wrap.append(b);
    items.push({ update: () => (swatch.style.background = current() || 'transparent') });
    return wrap;
  };

  const setLink = async () => {
    const prev = editor.getAttributes('link').href || '';
    const url = await promptDialog({ title: 'Link', label: 'URL', value: prev, placeholder: 'https://example.com', extra: prev ? 'Remove link' : null });
    if (url === null) return editor.commands.focus();
    if (url === '') return chain().extendMarkRange('link').unsetLink().run();
    chain().extendMarkRange('link').setLink({ href: /^(https?:|mailto:)/i.test(url) ? url : 'https://' + url }).run();
  };

  const align = (a, ic, title) =>
    btn(ic, title, () => (editor.isActive({ textAlign: a }) && a !== 'left' ? chain().unsetTextAlign().run() : chain().setTextAlign(a).run()), () => (a === 'left' ? !['center', 'right', 'justify'].some((x) => editor.isActive({ textAlign: x })) : editor.isActive({ textAlign: a })));

  const group = (...c) => h('div.tb-group', ...c);
  const row = h('div.tb-inner',
    group(btn('undo', 'Undo (Ctrl+Z)', () => chain().undo().run(), null, () => !editor.can().undo()), btn('redo', 'Redo (Ctrl+Y)', () => chain().redo().run(), null, () => !editor.can().redo())),
    group(styleSel, fontSel, sizeSel),
    group(
      btn('bold', 'Bold — click again to remove', () => chain().toggleBold().run(), () => editor.isActive('bold')),
      btn('italic', 'Italic — click again to remove', () => chain().toggleItalic().run(), () => editor.isActive('italic')),
      btn('underline', 'Underline — click again to remove', () => chain().toggleUnderline().run(), () => editor.isActive('underline')),
      btn('strike', 'Strikethrough — click again to remove', () => chain().toggleStrike().run(), () => editor.isActive('strike')),
      btn('sub', 'Subscript', () => chain().toggleSubscript().run(), () => editor.isActive('subscript')),
      btn('sup', 'Superscript', () => chain().toggleSuperscript().run(), () => editor.isActive('superscript')),
      btn('code', 'Inline code', () => chain().toggleCode().run(), () => editor.isActive('code'))),
    group(
      palette('color', 'Text color', COLORS, (c) => chain().setColor(c).run(), () => chain().unsetColor().run(), () => editor.getAttributes('textStyle').color || '#1c1b19'),
      palette('highlight', 'Highlight', MARKS, (c) => chain().setHighlight({ color: c }).run(), () => chain().unsetHighlight().run(), () => editor.getAttributes('highlight').color || '#fde68a'),
      btn('link', 'Link', setLink, () => editor.isActive('link')),
      btn('unlink', 'Remove link', () => chain().extendMarkRange('link').unsetLink().run(), null, () => !editor.isActive('link'))),
    group(
      align('left', 'left', 'Align left'),
      align('center', 'center', 'Center — click again to remove'),
      align('right', 'right', 'Align right — click again to remove'),
      align('justify', 'justify', 'Justify — click again to remove')),
    group(
      btn('list', 'Bullet list', () => chain().toggleBulletList().run(), () => editor.isActive('bulletList')),
      btn('olist', 'Numbered list', () => chain().toggleOrderedList().run(), () => editor.isActive('orderedList')),
      btn('tasks', 'Checklist', () => chain().toggleTaskList().run(), () => editor.isActive('taskList')),
      btn('outdent', 'Decrease indent', () => (editor.can().liftListItem('listItem') ? chain().liftListItem('listItem').run() : chain().liftListItem('taskItem').run()), null, () => !(editor.can().liftListItem('listItem') || editor.can().liftListItem('taskItem'))),
      btn('indent', 'Increase indent', () => (editor.can().sinkListItem('listItem') ? chain().sinkListItem('listItem').run() : chain().sinkListItem('taskItem').run()), null, () => !(editor.can().sinkListItem('listItem') || editor.can().sinkListItem('taskItem')))),
    group(
      btn('quote', 'Quote — click again to remove', () => chain().toggleBlockquote().run(), () => editor.isActive('blockquote')),
      btn('pilcrow', 'Code block', () => chain().toggleCodeBlock().run(), () => editor.isActive('codeBlock')),
      btn('minus', 'Divider line', () => chain().setHorizontalRule().run()),
      btn('pagebreak', 'Page break (Ctrl+Enter)', () => chain().setPageBreak().run()),
      btn('table', 'Insert table', () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), () => editor.isActive('table'))),
    group(
      btn('imageplus', 'Add image', pickImages),
      btn('clear', 'Clear all formatting', () => chain().unsetAllMarks().clearNodes().unsetTextAlign().run())));

  /* image options row — shows only while an image is selected */
  const setImg = (attrs) => chain().updateAttributes('image', attrs).run();
  const imgBtn = (label, title, run, isActive) => {
    const el = h('button.tb-chip', { type: 'button', title, onmousedown: (e) => e.preventDefault(), onclick: run }, label);
    items.push({ el, isActive });
    return el;
  };
  const imgRow = h('div.tb-inner.tb-img', { hidden: true },
    h('span.tb-label', icon('image', 15), 'Image'),
    group(...IMG_SIZES.map(([w, label]) => imgBtn(label, `Width ${w}`, () => setImg({ width: w }), () => editor.getAttributes('image').width === w))),
    group(
      btn('left', 'Align image left', () => setImg({ align: 'left' }), () => (editor.getAttributes('image').align || 'left') === 'left'),
      btn('center', 'Center image', () => setImg({ align: 'center', wrap: false }), () => editor.getAttributes('image').align === 'center'),
      btn('right', 'Align image right', () => setImg({ align: 'right' }), () => editor.getAttributes('image').align === 'right')),
    group(imgBtn('Title', 'Add or edit the title shown under the image', async () => {
      const cur = editor.getAttributes('image').caption || '';
      const v = await promptDialog({ title: 'Image title', label: 'Title (shown under the image)', value: cur, placeholder: 'e.g. Fig. 1 – Stator of an induction motor', confirmText: 'Save', type: 'text', extra: cur ? 'Remove title' : null });
      if (v !== null) setImg({ caption: v.slice(0, 160) });
    }, () => !!editor.getAttributes('image').caption),
      imgBtn('Wrap text', 'Text flows around the image (left / right images only)', () => { const a = editor.getAttributes('image'); setImg(a.wrap && a.align !== 'center' ? { wrap: false } : { wrap: true, align: a.align === 'right' ? 'right' : 'left', ...(parseFloat(a.width) > 70 ? { width: '40%' } : {}) }); }, () => !!editor.getAttributes('image').wrap && editor.getAttributes('image').align !== 'center')),
    group(
      imgBtn('No border', 'Remove the border', () => setImg({ borderWidth: 0 }), () => editor.getAttributes('image').borderWidth === 0),
      imgBtn('Thin', 'Thin border', () => setImg({ borderWidth: 1 }), () => editor.getAttributes('image').borderWidth === 1),
      imgBtn('Medium', 'Medium border', () => setImg({ borderWidth: 3 }), () => editor.getAttributes('image').borderWidth === 3),
      imgBtn('Thick', 'Thick border', () => setImg({ borderWidth: 6 }), () => editor.getAttributes('image').borderWidth === 6),
      palette('fill', 'Border color', IMG_BORDER_COLORS, (c) => setImg({ borderColor: c, borderWidth: editor.getAttributes('image').borderWidth || 3 }), () => setImg({ borderWidth: 0 }), () => editor.getAttributes('image').borderColor || '#1d1a16')),
    group(
      imgBtn('Square', 'Square corners', () => setImg({ radius: 0 }), () => editor.getAttributes('image').radius === 0),
      imgBtn('Rounded', 'Rounded corners', () => setImg({ radius: 14 }), () => editor.getAttributes('image').radius === 14),
      imgBtn('Round', 'Very round corners', () => setImg({ radius: 36 }), () => editor.getAttributes('image').radius === 36)),
    group(btn('trash', 'Delete image', () => chain().deleteSelection().run())));

  /* table options row — shows only while the cursor is inside a table.
     Every action has a text label so it is obvious what it does. */
  const T = (ic, label, run, can) => {
    const el = h('button.tb-chip.tb-chip-ic', { type: 'button', title: label, onmousedown: (e) => e.preventDefault(), onclick: run }, icon(ic, 15), h('span', null, label));
    items.push({ el, isDisabled: can ? () => !can() : null });
    return el;
  };
  const tblRow = h('div.tb-inner.tb-img', { hidden: true },
    h('span.tb-label', icon('table', 15), 'Table'),
    group(
      T('colbefore', 'Col left', () => chain().addColumnBefore().run(), () => editor.can().addColumnBefore()),
      T('colafter', 'Col right', () => chain().addColumnAfter().run(), () => editor.can().addColumnAfter()),
      T('x', 'Del col', () => chain().deleteColumn().run(), () => editor.can().deleteColumn())),
    group(
      T('rowbefore', 'Row above', () => chain().addRowBefore().run(), () => editor.can().addRowBefore()),
      T('rowafter', 'Row below', () => chain().addRowAfter().run(), () => editor.can().addRowAfter()),
      T('x', 'Del row', () => chain().deleteRow().run(), () => editor.can().deleteRow())),
    group(
      T('tableprops', 'Header row', () => chain().toggleHeaderRow().run()),
      T('col', 'Header col', () => chain().toggleHeaderColumn().run()),
      T('merge', 'Merge', () => chain().mergeCells().run(), () => editor.can().mergeCells()),
      T('split', 'Split', () => chain().splitCell().run(), () => editor.can().splitCell())),
    group(
      palette('fill', 'Cell color', CELL_COLORS, (c) => chain().setCellAttribute('backgroundColor', c).run(), () => chain().setCellAttribute('backgroundColor', null).run(), () => editor.getAttributes('tableCell').backgroundColor || editor.getAttributes('tableHeader').backgroundColor || '#ffffff'),
      T('trash', 'Delete table', () => chain().deleteTable().run())));

  /* Section titles shown in the SIDEBAR (CSS prints them with .tb-group::before { content: attr(data-label) }).
     The order matches the groups inside `row` above — if you add / move a group, update this list. */
  ['History', 'Style', 'Text', 'Color & link', 'Align', 'Lists', 'Blocks', 'Insert'].forEach((t, i) => {
    if (row.children[i]) row.children[i].dataset.label = t;
  });

  /* QUICK STRIP — the few buttons used all the time (always visible above the page, great on phones).
     They are real toolbar buttons too, so their active / disabled state stays in sync automatically. */
  const quick = h('div.tb-quick', { role: 'toolbar', 'aria-label': 'Quick format' },
    btn('undo', 'Undo', () => chain().undo().run(), null, () => !editor.can().undo()),
    btn('redo', 'Redo', () => chain().redo().run(), null, () => !editor.can().redo()),
    h('span.tb-sep'),
    btn('bold', 'Bold', () => chain().toggleBold().run(), () => editor.isActive('bold')),
    btn('italic', 'Italic', () => chain().toggleItalic().run(), () => editor.isActive('italic')),
    btn('underline', 'Underline', () => chain().toggleUnderline().run(), () => editor.isActive('underline')),
    h('span.tb-sep'),
    btn('list', 'Bullet list', () => chain().toggleBulletList().run(), () => editor.isActive('bulletList')),
    btn('tasks', 'Checklist', () => chain().toggleTaskList().run(), () => editor.isActive('taskList')),
    btn('imageplus', 'Add image', pickImages));

  // table / image option panels come FIRST so they appear at the top of the sidebar when something is selected
  const el = h('div.tb-stack', tblRow, imgRow, row);

  const refresh = () => {
    styleSel.value = [1, 2, 3].map(String).find((l) => editor.isActive('heading', { level: +l })) || 'p';
    const size = (editor.getAttributes('textStyle').fontSize || '').replace('px', '');
    sizeSel.value = SIZES.includes(size) ? size : '';
    const ff = editor.getAttributes('textStyle').fontFamily || '';
    fontSel.value = FONTS.some(([, v]) => v === ff) ? ff : '';
    // image / table option panels: when one APPEARS, scroll the sidebar to the top so it is visible
    const wasImg = !imgRow.hidden, wasTbl = !tblRow.hidden;
    // the image options appear only after the image was CLICKED (class set by editor/imageView.js)
    imgRow.hidden = !(editor.isActive('image') && editor.view.nodeDOM(editor.state.selection.from)?.classList?.contains('picked'));
    tblRow.hidden = !editor.isActive('table');
    if ((!imgRow.hidden && !wasImg) || (!tblRow.hidden && !wasTbl)) el.closest('.side-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
    for (const i of items) {
      if (i.update) i.update();
      else {
        i.el.classList.toggle('active', !!i.isActive?.());
        if (i.el.tagName === 'BUTTON' && i.isDisabled) i.el.disabled = !!i.isDisabled();
      }
    }
  };
  editor.on('transaction', refresh);
  refresh();
  return { el, quick, refresh };
}
