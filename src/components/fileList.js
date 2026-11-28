/**
 * ============================================================================
 *  fileList.js — one compact row per file + the preview viewer
 * ============================================================================
 *  Used by BOTH:
 *     /files        (owner view: can toggle public/private and delete)
 *     /@username    (visitor view: preview + download only)
 *
 *  fileRow(file, { owner, onChange, onDelete })  → <article> element
 *  previewFile(file, onProgress)                 → opens image / pdf / video / audio / text viewer
 *  saveFile(file, onProgress)                    → downloads the original file
 */
/**
 * HOW TO EXTEND — TO ADD A ROW BUTTON: add it to `actions` in fileRow(). TO PREVIEW A NEW TYPE: add it to TYPES in lib/files.js and handle the kind in previewFile().
 */
import { h, toast, formatBytes, timeBadge, onOutside } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { typeInfo, fetchFileBlob } from '../lib/files.js';
import { downloadBlob } from '../lib/clipboard.js';
import { openLightbox } from '../lib/lightbox.js';
import { copyText } from '../lib/clipboard.js';

const MAX_TEXT_PREVIEW = 600 * 1000; // characters shown in the text viewer

/* ---------------------------------------------------------------- viewer */

/** A simple full-screen modal with a title bar. Returns { close }. */
function openViewer(title, body, file) {
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
    document.body.style.overflow = '';
  };
  const onKey = (e) => e.key === 'Escape' && (e.stopPropagation(), close());
  const overlay = h('div.viewer-overlay', { onclick: (e) => e.target === overlay && close() },
    h('div.viewer', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div.viewer-bar',
        h('strong', null, title),
        h('div.viewer-actions',
          h('button.icon-btn', { title: 'Download', 'aria-label': 'Download', onclick: () => saveFile(file) }, icon('download', 18)),
          h('button.icon-btn', { title: 'Close', 'aria-label': 'Close', onclick: close }, icon('x', 18)))),
      h('div.viewer-body', body)));
  document.body.append(overlay);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey, true);
  return { close };
}

/** Download the ORIGINAL file (not converted). */
export async function saveFile(file, onProgress) {
  try {
    const blob = await fetchFileBlob(file, onProgress);
    downloadBlob(blob, file.name);
  } catch (e) {
    console.error(e);
    toast(e.code === 'permission-denied' ? 'Not allowed.' : 'Download failed.', 'error');
  }
}

/** Open the right viewer for the file type. */
export async function previewFile(file, onProgress) {
  const { preview } = typeInfo(file);
  if (!preview) return saveFile(file, onProgress);
  try {
    const blob = await fetchFileBlob(file, onProgress);
    // The MIME type is forced from the *kind* of preview, never trusted from the upload (safety).
    const mime = { image: file.type || 'image/png', pdf: 'application/pdf', video: file.type || 'video/mp4', audio: file.type || 'audio/mpeg' }[preview];
    if (preview === 'text') {
      const text = (await blob.text()).slice(0, MAX_TEXT_PREVIEW);
      return openViewer(file.name, h('pre.viewer-text', null, text), file);
    }
    const url = URL.createObjectURL(new Blob([blob], { type: mime }));
    if (preview === 'image') {
      return openLightbox([{ src: url, name: file.name.replace(/\.[^.]+$/, ''), caption: file.name }], 0, { onClose: () => URL.revokeObjectURL(url) });
    }
    const body =
      preview === 'pdf' ? h('iframe.viewer-frame', { src: url, title: file.name })
      : preview === 'video' ? h('video.viewer-media', { src: url, controls: true, autoplay: true, playsinline: true })
      : h('audio.viewer-audio', { src: url, controls: true, autoplay: true });
    const v = openViewer(file.name, body, file);
    const origClose = v.close;
    new MutationObserver((_, ob) => { if (!document.body.contains(body)) { URL.revokeObjectURL(url); ob.disconnect(); } }).observe(document.body, { childList: true });
    return origClose;
  } catch (e) {
    console.error(e);
    toast('Could not open this file.', 'error');
  }
}

/* ------------------------------------------------------------------- row */

/**
 * @param file     file record from files.js
 * @param opts.owner     show visibility toggle + delete
 * @param opts.username  owner's @username — needed to build the shareable link
 * @param opts.onChange  (file, 'public' | 'private') => void   — chosen in the dropdown
 * @param opts.onDelete  (file) => void
 */
export function fileRow(file, { owner = false, username = '', onChange, onDelete } = {}) {
  const t = typeInfo(file);
  const incomplete = file.ready === false;

  // a button that shows a live percentage while its async action is running
  const progressBtn = (ic, title, action, cls = '') => {
    const btn = h('button.icon-btn' + cls, { type: 'button', title, 'aria-label': title }, icon(ic, 17));
    btn.addEventListener('click', async () => {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.classList.add('busy');
      try {
        await action((p) => (btn.dataset.pct = Math.round(p * 100) + '%'));
      } finally {
        btn.disabled = false;
        btn.classList.remove('busy');
        delete btn.dataset.pct;
      }
    });
    return btn;
  };

  // visibility dropdown: click → choose Public or Private (never a blind one-click toggle)
  const visDropdown = () => {
    const wrap = h('div.menu-wrap');
    const cur = file.visibility;
    const btn = h('button.vis-btn', { type: 'button', title: 'Who can see this file', 'aria-haspopup': 'menu', 'aria-expanded': 'false' },
      icon(cur === 'public' ? 'globe' : 'lock', 15), h('span', null, cur === 'public' ? 'Public' : 'Private'), icon('down', 13));
    let menu = null, off = null;
    const close = () => { menu?.remove(); menu = null; off?.(); btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => {
      if (menu) return close();
      const opt = (v, ic, label, sub) => h('button.menu-item' + (v === cur ? '.sel' : ''), { role: 'menuitemradio', 'aria-checked': String(v === cur), onclick: () => { close(); if (v !== cur) onChange?.(file, v); } },
        icon(ic, 16), h('span.mi-text', h('b', null, label), h('small', null, sub)), v === cur ? icon('check', 15) : null);
      menu = h('div.menu.vis-menu', { role: 'menu' }, opt('public', 'globe', 'Public', 'Shown on your public link'), opt('private', 'lock', 'Private', 'Only you can see it'));
      wrap.append(menu);
      btn.setAttribute('aria-expanded', 'true');
      off = onOutside(wrap, close);
    });
    wrap.append(btn);
    return wrap;
  };

  const actions = h('div.item-actions',
    !incomplete && t.preview ? progressBtn('eye', 'Preview', (cb) => previewFile(file, cb)) : null,
    !incomplete ? progressBtn('download', 'Download', (cb) => saveFile(file, cb)) : null,
    // copy a link that opens this file on the public profile (only meaningful when the file is public)
    !incomplete && username && file.visibility === 'public'
      ? h('button.icon-btn', { type: 'button', title: 'Copy file link', 'aria-label': 'Copy file link', onclick: () => copyText(`${location.origin}/@${username}?tab=files&file=${file.id}`, 'File link copied') }, icon('link', 17))
      : null,
    owner && !incomplete ? visDropdown() : null,
    owner ? h('button.icon-btn.danger', { type: 'button', title: 'Delete', 'aria-label': 'Delete', onclick: () => onDelete?.(file) }, icon('trash', 17)) : null);

  return h('article.item.file-row' + (incomplete ? '.incomplete' : ''),
    h('span.file-badge.' + t.cls, icon(t.icon, 20), t.ext ? h('i', null, t.ext.slice(0, 4)) : null),
    h('div.file-main',
      h('h3', { title: file.name }, file.name),
      h('div.meta',
        h('span', null, formatBytes(file.size)),
        timeBadge(file.createdAt),
        incomplete ? h('span.badge.warn', icon('alert', 12), 'Incomplete') : null,
        null)),
    actions);
}
