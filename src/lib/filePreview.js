import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { getUserFileBlob, downloadUserFile } from './db.js';

const TEXT_TYPES = new Set(['text/plain', 'text/markdown', 'text/csv', 'application/json', 'application/xml']);
const TEXT_EXT = /\.(txt|md|csv|json|xml|log|html|css|js|ts|yml|yaml)$/i;
const fmtSize = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;

/**
 * Opens a unified file preview dialog. The original bytes are fetched from the
 * Firestore chunk collection only after the user asks to preview the file.
 * Object URLs are revoked when the dialog closes to avoid accumulating memory.
 */
export async function openFilePreview(file) {
  const overlay = h('div.file-preview-overlay');
  const closeBtn = h('button.file-preview-icon', { type: 'button', title: 'Close preview', 'aria-label': 'Close preview' }, icon('x', 20));
  const body = h('div.file-preview-body', h('div.file-preview-loading', h('span.spinner'), h('p', 'Preparing preview…')));
  const title = h('div.file-preview-title', h('strong', file.name), h('span', `${fmtSize(file.size)} · ${file.type || 'Unknown type'}`));
  const downloadBtn = h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => {
    try { await downloadUserFile(file); toast('Download started', 'success'); }
    catch (e) { toast(e.message || 'Download failed', 'error'); }
  } }, icon('download', 15), 'Download');
  const header = h('header.file-preview-header', title, h('div.file-preview-actions', downloadBtn, closeBtn));
  overlay.append(h('section.file-preview-dialog', { role: 'dialog', 'aria-modal': 'true', 'aria-label': `Preview ${file.name}` }, header, body));
  document.body.append(overlay);

  let objectUrl = null;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    objectUrl && URL.revokeObjectURL(objectUrl);
    overlay.remove();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);

  try {
    const blob = await getUserFileBlob(file);
    if (closed) return;
    objectUrl = URL.createObjectURL(blob);
    const type = (file.type || '').toLowerCase();
    let content;
    if (type.startsWith('image/')) {
      const img = h('img.file-preview-image', { src: objectUrl, alt: file.name });
      content = h('div.file-preview-media', img);
    } else if (type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      content = h('iframe.file-preview-pdf', { src: objectUrl, title: `PDF preview: ${file.name}` });
    } else if (type.startsWith('video/')) {
      content = h('div.file-preview-media', h('video.file-preview-video', { src: objectUrl, controls: true, playsinline: true, preload: 'metadata' }));
    } else if (type.startsWith('audio/')) {
      content = h('div.file-preview-audio', icon('music', 42), h('p', file.name), h('audio', { src: objectUrl, controls: true, preload: 'metadata' }));
    } else if (TEXT_TYPES.has(type) || TEXT_EXT.test(file.name)) {
      const text = await blob.text();
      if (closed) return;
      content = h('pre.file-preview-text', text.slice(0, 2_000_000));
    } else {
      const ext = file.name.includes('.') ? file.name.split('.').pop().toUpperCase() : 'FILE';
      content = h('div.file-preview-unsupported',
        h('div.file-preview-file-icon', icon('file', 38)),
        h('h3', 'Preview unavailable'),
        h('p', `${ext} files aren't supported for in-browser preview.`),
        h('p.file-preview-muted', 'Download the file to open it with a compatible application.'),
        h('button.btn.btn-primary', { type: 'button', onclick: async () => {
          try { await downloadUserFile(file); toast('Download started', 'success'); }
          catch (e) { toast(e.message || 'Download failed', 'error'); }
        } }, icon('download', 16), 'Download file'));
    }
    if (!closed) body.replaceChildren(content);
  } catch (error) {
    if (!closed) body.replaceChildren(h('div.file-preview-error', icon('alert-circle', 28), h('p', error.message || 'Could not load this file.')));
  }
}
