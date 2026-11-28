/**
 * ============================================================================
 *  /files — the dedicated FILE section (owner view)
 * ============================================================================
 *  Only files live here (notes are separate). Upload any number of files of
 *  any size; each is Public (shown on your public link, tab "Files") or
 *  Private (only you) — pick it from the dropdown on each row.
 *
 *  Uploading : progress is shown in a floating tray (src/lib/uploadTray.js),
 *              so the page itself never jumps while files upload.
 *  The list  : updated with reconcile() — rows that did not change are left
 *              alone, so nothing flickers when a file is added or changed.
 *  ?q=name   : opens the page with the search box pre-filled (used by the header search).
 */
/**
 * HOW TO EXTEND — Uploads are handed to uploadTray.js; this page only lists and manages the stored files.
 */
import { h, toast, setTitle, confirmDialog, formatBytes, spinner, reconcile, setEmpty } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { listenMyFiles, deleteFile, setFileVisibility } from '../lib/files.js';
import { enqueueUploads } from '../lib/uploadTray.js';
import { fileRow } from '../components/fileList.js';

const STALE_MS = 15 * 60 * 1000; // an unfinished upload older than this is shown as "Incomplete"

export default function filesPage(app) {
  setTitle('Files');
  const { user } = state;
  const main = shell(app);

  let visibility = 'public'; // default for NEW uploads
  let all = [];
  let filter = (new URLSearchParams(location.search).get('q') || '').trim().toLowerCase();

  /* ------------------------------------------------------------ header */
  const stats = h('span.chip');
  const send = (list) => enqueueUploads(list, { uid: user.uid, visibility });
  const picker = h('input', { type: 'file', multiple: true, hidden: true, onchange: (e) => (send(e.target.files), (e.target.value = '')) });

  // default visibility for new uploads
  const visBtns = h('div.vis-toggle', { role: 'radiogroup', 'aria-label': 'Default visibility for new files' });
  const drawVis = () =>
    visBtns.replaceChildren(
      ...[['public', 'globe', 'Public'], ['private', 'lock', 'Private']].map(([v, ic, label]) =>
        h('button' + (visibility === v ? '.active' : ''), { type: 'button', role: 'radio', 'aria-checked': String(visibility === v), title: `New files: ${label}`, onclick: () => ((visibility = v), drawVis()) }, icon(ic, 15), label)));
  drawVis();

  /* ---------------------------------------------------------- drop zone */
  const zone = h('div.dropzone', { tabindex: '0', role: 'button', 'aria-label': 'Choose files to upload', onclick: () => picker.click(),
      onkeydown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), picker.click()) },
    h('span.dz-ic', icon('cloudup', 26)),
    h('span.dz-text', h('b', null, 'Drop files'), ' or tap to upload'));
  ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => (e.preventDefault(), zone.classList.add('over'))));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => (e.preventDefault(), zone.classList.remove('over'))));
  zone.addEventListener('drop', (e) => send(e.dataTransfer.files));

  /* ------------------------------------------------------------- list */
  const list = h('div.list', spinner());
  const searchInput = h('input', { type: 'search', placeholder: 'Filter', 'aria-label': 'Filter files', value: filter, oninput: (e) => ((filter = e.target.value.trim().toLowerCase()), draw()) });
  const search = h('label.search', { hidden: true }, icon('search', 16), searchInput);

  const changeVisibility = async (f, v) => {
    try { await setFileVisibility(f.id, v); toast(v === 'public' ? 'Now public' : 'Now private', 'success', 1400); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (f) => {
    if (!(await confirmDialog({ title: 'Delete file?', message: f.name, confirmText: 'Delete', danger: true }))) return;
    try { await deleteFile(f); toast('Deleted', 'success'); } catch (e) { toast(e.message, 'error'); }
  };

  function draw() {
    // hide fresh unfinished uploads (the tray already shows them)
    const files = all.filter((f) => f.ready !== false || (f.createdAt && Date.now() - f.createdAt.toMillis() > STALE_MS));
    const done = files.filter((f) => f.ready !== false);
    stats.replaceChildren(icon('storage', 14), `${done.length} · ${formatBytes(done.reduce((s, f) => s + f.size, 0))}`);
    search.hidden = files.length < 6 && !filter;
    const shown = filter ? files.filter((f) => f.name.toLowerCase().includes(filter)) : files;
    if (!shown.length) return setEmpty(list, h('div.empty', icon('inbox', 30), h('p', null, filter ? 'No match' : 'No files yet')));
    reconcile(list, shown, {
      key: (f) => f.id,
      sig: (f) => [f.name, f.size, f.visibility, f.ready, f.createdAt?.seconds, state.profile?.username].join('|'),
      render: (f) => fileRow(f, { owner: true, username: state.profile?.username, onChange: changeVisibility, onDelete: remove }),
    });
  }

  /* ------------------------------------------------------------ mount */
  main.append(
    h('div.page-head',
      h('h1.page-title', icon('folder', 24), 'Files'), stats),
    // the Public/Private selector sits on the top-centre edge of the drop zone
    h('div.dz', visBtns, zone),
    search, list, picker);

  return listenMyFiles(user.uid, (files) => ((all = files), draw()),
    (e) => setEmpty(list, h('p.muted', null, e.code === 'permission-denied' ? 'Deploy the latest firestore.rules.' : e.message)));
}
