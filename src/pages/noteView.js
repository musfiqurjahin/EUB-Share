/**
 * ============================================================================
 *  /@username/:noteId — reading a note (public view, also used by the owner)
 * ============================================================================
 *  Built for the "write on phone, copy on the lab PC" workflow:
 *    • Copy all (keeps formatting when pasted into Word/Docs)
 *    • select text → "Copy selection"
 *    • click an image → full-screen previewer (copy / save)
 *    • Download menu → PDF, Word, plain text   (lib/export.js)
 *  The HTML is sanitized again before it is shown (lib/sanitize.js).
 */
/**
 * HOW TO EXTEND — enhance() adds the image wrappers (preview / copy / save). Paragraph blocks have NO hover copy/download chips any more. Add new "enhancements" there.
 */
import { h, setTitle, spinner, toast, onOutside, shareUrl, fill, timeBadge } from '../lib/ui.js';
import { setPublicScope, clearPublicScope } from '../lib/searchIndex.js';
import { icon } from '../lib/icons.js';
import { shell, avatar } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { getNote, getProfile, normalizeUsername } from '../lib/db.js';
import { sanitizeNoteHtml, captionsAsParagraphs } from '../lib/sanitize.js';
import { copyText, copyRich, copyImage, downloadImage } from '../lib/clipboard.js';
import { openLightbox } from '../lib/lightbox.js';
import { htmlToText, tableToText } from '../lib/text.js';
import { exportPdf, exportDocx, exportTxt, fileSafe } from '../lib/export.js';
import { verifiedBadge } from '../components/verifiedBadge.js';
import notFound from './notFound.js';

function flash(btn, label) {
  const old = btn.innerHTML;
  btn.classList.add('done');
  btn.replaceChildren(icon('check', 15), h('span.lbl', null, label));
  setTimeout(() => {
    btn.classList.remove('done');
    btn.innerHTML = old;
  }, 1400);
}

/** Wrap every image of the rendered note (click = preview, hover = View / Copy / Save). */
function enhance(content, title) {
  // images → compact wrapper with View / Copy / Save buttons + click-to-preview
  const gallery = [...content.querySelectorAll('img')].map((im, k) => ({ src: im.getAttribute('src'), name: `${fileSafe(title)}-${k + 1}` }));
  let n = 0;
  for (const img of [...content.querySelectorAll('img')]) {
    const idx = n++;
    const src = img.getAttribute('src');
    const width = img.style.width;
    const align = img.getAttribute('data-align') || 'left';
    // border, corners and position chosen in the editor (the sanitizer already limited them to safe values)
    const st = img.style;
    const caption = img.getAttribute('data-caption') || '';
    const wrapText = img.hasAttribute('data-textwrap') && align !== 'center' && parseFloat(width) <= 70;
    const border = [st.borderWidth ? `border-width:${st.borderWidth}` : '', st.borderWidth && st.borderWidth !== '0px' ? `border-style:${st.borderStyle || 'solid'};border-color:${st.borderColor || 'var(--ink)'}` : '', st.borderRadius ? `border-radius:${st.borderRadius}` : ''];
    const look = [wrapText || caption ? 'width:100%' : st.width ? `width:${st.width}` : '', ...border].filter(Boolean).join(';');
    const place = wrapText ? `width:${width}` : null; // wrapped images float: the block carries the width
    img.removeAttribute('style');
    const viewBtn = h('button', { type: 'button', 'aria-label': 'Preview image', onclick: () => openLightbox(gallery, idx) }, icon('expand', 14), h('span.lbl', null, 'View'));
    const copyBtn = h('button.primary', { type: 'button', 'aria-label': 'Copy image', onclick: async (e) => { const b = e.currentTarget; if (await copyImage(src)) flash(b, 'Copied'); } }, icon('copy', 14), h('span.lbl', null, 'Copy'));
    const saveBtn = h('button', { type: 'button', 'aria-label': 'Download image', onclick: () => downloadImage(src, gallery[idx].name) }, icon('download', 14), h('span.lbl', null, 'Save'));
    const clone = img.cloneNode();
    clone.addEventListener('click', () => openLightbox(gallery, idx));
    const wrap = h('span.img-wrap', { style: look || null, class: width ? 'sized' : null }, clone, h('span.img-actions', viewBtn, copyBtn, saveBtn));
    const fit = () => wrap.classList.toggle('narrow', wrap.clientWidth < 230);
    clone.addEventListener('load', fit);
    requestAnimationFrame(fit);
    // with a title the picture + title share one box that carries the width
    const fig = caption ? h('span.img-fig', { style: wrapText ? 'width:100%' : width ? `width:${width}` : null }, wrap, h('span.img-caption', caption)) : null;
    const block = h('div.img-block' + (wrapText ? '.wrap' : ''), { dataset: { align }, style: place }, fig || wrap);
    const parent = img.parentElement;
    if (parent && parent !== content && parent.tagName === 'P' && parent.textContent.trim() === '' && parent.querySelectorAll('img').length === 1) parent.replaceWith(block);
    else img.replaceWith(block);
  }
}

export default async function noteView(app, [rawName, id]) {
  const main = shell(app);
  main.append(spinner());

  let note;
  try {
    note = await getNote(id);
  } catch (e) {
    return notFound(app, [], { title: 'Error', message: e.message });
  }
  if (!note) return notFound(app, [], { title: 'Note not found', message: 'Deleted, or private.' });

  const author = await getProfile(note.uid).catch(() => null);
  const uname = author?.username || normalizeUsername(rawName);
  if (author?.username && normalizeUsername(rawName) !== author.username) history.replaceState({}, '', `/@${author.username}/${id}`);

  const clean = sanitizeNoteHtml(note.html);
  const title = note.title || 'Untitled note';
  setTitle(title);
  const mine = state.user?.uid === note.uid;
  const exportHtml = captionsAsParagraphs(clean); // image titles become a line under the image in copy / PDF / Word / text
  const plain = () => htmlToText(exportHtml);

  /* ---- download menu */
  const dlWrap = h('div.download-wrap');
  const dlBtn = h('button.btn.btn-outline.btn-sm', { 'aria-haspopup': 'menu' }, icon('download', 15), 'Download', icon('down', 14));
  let menu = null;
  const closeMenu = () => (menu?.remove(), (menu = null));
  const run = (fn, label) => async () => {
    closeMenu();
    try {
      toast(`Preparing ${label}…`, 'info', 1400);
      await fn(title, exportHtml);
    } catch (e) {
      console.error(e);
      toast(`Could not create ${label}: ${e.message}`, 'error', 4500);
    }
  };
  const item = (ic, label, sub, fn) => h('button.menu-item', { role: 'menuitem', onclick: fn }, icon(ic, 17), h('span', h('span', null, label), h('small', null, sub)));
  dlBtn.addEventListener('click', () => {
    if (menu) return closeMenu();
    menu = h('div.menu', { role: 'menu' },
      item('filedown', 'PDF', '', run(exportPdf, 'PDF')),
      item('file', 'Word', '.docx', run(exportDocx, 'Word file')),
      item('file', 'Text', '.txt', run(exportTxt, 'text file')));
    dlWrap.append(menu);
    onOutside(dlWrap, closeMenu);
  });
  dlWrap.append(dlBtn);

  /* ---- content */
  const content = h('div.prose', { html: clean });
  enhance(content, title);

  // wide tables scroll sideways inside their own box; each gets a "copy table" button (pastes into Excel/Word)
  for (const t of [...content.querySelectorAll('table')]) {
    const wrap = h('div.table-wrap');
    t.replaceWith(wrap);
    wrap.append(h('div.table-scroll', t), h('button.tbl-copy', { type: 'button', title: 'Copy table', 'aria-label': 'Copy table', onclick: (e) => { const b = e.currentTarget; copyRich(t.outerHTML, tableToText(t), 'Table copied'); b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1200); } }, icon('copy', 14)));
  }

  // visitors search only this person's PUBLIC notes and files
  if (note.visibility !== 'private') setPublicScope({ uid: note.uid, username: uname });
  // select any text → floating "Copy selection" button
  const selBtn = h('button.sel-pop', { type: 'button', hidden: true, onmousedown: (e) => e.preventDefault(), onclick: async () => {
    const sel = getSelection();
    const txt = sel.toString().trim();
    if (!txt) return;
    const box = document.createElement('div');
    box.append(sel.getRangeAt(0).cloneContents());
    await copyRich(box.innerHTML, txt, 'Selection copied');
    selBtn.hidden = true;
  } }, icon('copy', 14), 'Copy selection');
  const onSel = () => {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !content.contains(sel.anchorNode) || !sel.toString().trim()) { selBtn.hidden = true; return; }
    const r = sel.getRangeAt(0).getBoundingClientRect();
    selBtn.hidden = false;
    selBtn.style.top = `${Math.max(8, r.top - 44)}px`;
    selBtn.style.left = `${Math.min(innerWidth - 150, Math.max(8, r.left + r.width / 2 - 65))}px`;
  };
  document.addEventListener('selectionchange', onSel);
  document.body.append(selBtn);

  const hasContent = clean.replace(/<[^>]+>/g, '').trim() || clean.includes('<img');

  fill(main,
    h('div.note-page.view',
      h('div.note-bar',
        h('a.btn.btn-ghost.btn-sm', { href: '/@' + uname }, icon('back', 15), '@' + uname),
        h('div.note-bar-actions',
          h('button.btn.btn-primary.btn-sm', { onclick: () => copyRich(exportHtml, plain(), 'Everything copied') }, icon('copy', 15), 'Copy'),
          dlWrap,
          h('button.btn.btn-outline.btn-sm.btn-icon', { title: 'Copy note link', 'aria-label': 'Copy note link', onclick: () => copyText(shareUrl(uname, id), 'Note link copied') }, icon('link', 15)),
          mine ? h('a.btn.btn-outline.btn-sm', { href: '/edit/' + id }, icon('edit', 15), 'Edit') : null)),
      h('article.paper',
        h('h1.paper-title', null, title),
        h('div.paper-meta', author ? avatar(author, 26) : null, h('a.meta-author', { href: '/@' + uname }, author?.displayName || '@' + uname), verifiedBadge(author, { size: 15 }), h('span.meta-dot', null, '·'), timeBadge(note.createdAt ?? note.updatedAt), note.visibility !== 'public' ? h('span.badge', null, note.visibility) : null),
        hasContent ? content : h('div.empty', icon('inbox', 28))))
  );

  return () => {
    document.removeEventListener('selectionchange', onSel);
    selBtn.remove();
    clearPublicScope();
  };
}
