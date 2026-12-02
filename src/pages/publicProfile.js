/**
 * ============================================================================
 *  /@username — the public profile (the link you share)
 * ============================================================================
 *  Top    : cover (own photo or the default EUB-CSE banner), avatar, name,
 *           bio, social icons, copy-link.
 *  Tabs   : Notes | Files   (counts update live; ?tab=files opens Files directly)
 *  Private account → getProfileByUsername() returns null → animated "not found".
 *
 *  Both lists are realtime listeners, so a new public note/file shows up on
 *  the lab computer the moment it is saved.
 */
/**
 * HOW TO EXTEND — Query params: ?tab=files · ?q=<filter> · ?file=<fileId> (single shared file). Scope for the header search is set here.
 */
import { h, setTitle, spinner, shareUrl, reconcile, setEmpty, fill, timeBadge } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell, avatar } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { getProfileByUsername, listenPublicNotes, normalizeUsername } from '../lib/db.js';
import { listenPublicFiles } from '../lib/files.js';
import { setPublicScope, clearPublicScope } from '../lib/searchIndex.js';
import { copyText } from '../lib/clipboard.js';
import { brandOf } from '../lib/social.js';
import { cover } from '../components/cover.js';
import { verifiedBadge } from '../components/verifiedBadge.js';
import { fileRow } from '../components/fileList.js';
import { openLightbox } from '../lib/lightbox.js';
import notFound from './notFound.js';

export default async function publicProfile(app, [rawName]) {
  const name = normalizeUsername(rawName);
  const main = shell(app);
  main.append(spinner());

  /* ---- load the profile (null = missing OR private) ---------------------- */
  let profile;
  try {
    profile = await getProfileByUsername(name);
  } catch (e) {
    return notFound(app, [], { title: 'Error', message: e.message });
  }
  if (!profile) return notFound(app, [], { title: 'Profile not found', message: 'This link is wrong, or the profile is private.' });
  if (rawName !== name) history.replaceState({}, '', '/@' + name); // fix upper-case links

  setTitle(profile.displayName);
  // header search on this page only finds this person's PUBLIC notes + files (private ones never appear)
  setPublicScope({ uid: profile.uid, username: profile.username });
  const mine = state.user?.uid === profile.uid;

  /* ---- avatar (click → full-screen preview) ------------------------------ */
  const av = avatar(profile, 104);
  const avImg = av.querySelector('img');
  const avWrap = profile.photoURL && avImg
    ? h('button.avatar-zoom', { type: 'button', title: 'View photo', 'aria-label': 'View photo', onclick: () => openLightbox([{ src: profile.photoURL, name: `${profile.username}-photo`, caption: profile.displayName }], 0, { origin: avImg }) }, av)
    : av;

  const cov = cover(profile.coverURL || '', { name: profile.username });

  /* ---- tabs -------------------------------------------------------------- */
  const notesCount = h('em', null, '0');
  const filesCount = h('em', null, '0');
  const notesList = h('div.list', spinner());
  const filesList = h('div.list', spinner());
  let fileQuery = (new URLSearchParams(location.search).get('q') || '').trim().toLowerCase(); // set by the header search
  let sharedFileOn = !!new URLSearchParams(location.search).get('file');
  const sharedFile = new URLSearchParams(location.search).get('file'); // ?file=<id> → a shared single-file link
  let filesAll = [];
  const filterChip = h('div.filter-chip', { hidden: true });
  const tabNotes = h('button.tab', { type: 'button', onclick: () => setTab('notes') }, icon('notes', 16), 'Notes', notesCount);
  const tabFiles = h('button.tab', { type: 'button', onclick: () => setTab('files') }, icon('folder', 16), 'Files', filesCount);

  function setTab(t) {
    tabNotes.classList.toggle('active', t === 'notes');
    tabFiles.classList.toggle('active', t === 'files');
    notesList.hidden = t !== 'notes';
    filesList.hidden = t !== 'files';
    filterChip.hidden = t !== 'files' || !fileQuery;
    history.replaceState({}, '', `/@${profile.username}${t === 'files' ? '?tab=files' : ''}`);
  }

  /* ---- page -------------------------------------------------------------- */
  fill(main,
    h('section.card.profile-card',
      cov.el,
      h('div.profile-head',
        h('div.profile-avatar', avWrap),
        h('div.profile-info',
          h('h1', null, profile.displayName, verifiedBadge(profile, { size: 24 })),
          h('div.profile-handle', '@' + profile.username, profile.isPublic === false ? h('span.badge.priv', icon('lock', 12), 'Private') : null),
          profile.bio ? h('p.profile-bio', null, profile.bio) : null,
          (profile.links || []).length
            ? h('div.social-icons', profile.links.map((l) => {
                if (!/^(https?:|mailto:)/i.test(l.url)) return null;
                const b = brandOf(l.url);
                return h('a.social-ico.b-' + b.icon, { href: l.url, target: '_blank', rel: 'noopener noreferrer nofollow', title: b.label, 'aria-label': b.label }, icon(b.icon, 19));
              }))
            : null),
        h('div.profile-actions',
          h('button.icon-btn', { title: 'Copy link', 'aria-label': 'Copy link', onclick: () => copyText(shareUrl(profile.username), 'Link copied') }, icon('copy', 17)),
          mine ? h('a.icon-btn', { href: '/profile', title: 'Edit profile', 'aria-label': 'Edit profile' }, icon('edit', 17)) : null))),
    h('div.tabs.tabs-line', tabNotes, tabFiles),
    notesList, filterChip, filesList
  );
  const p0 = new URLSearchParams(location.search);
  setTab(p0.get('tab') === 'files' || p0.get('file') ? 'files' : 'notes');

  /* ---- live data --------------------------------------------------------- */
  const empty = (ic) => h('div.empty', icon(ic, 30));
  const unsubNotes = listenPublicNotes(profile.uid, (notes) => {
    notesCount.textContent = notes.length;
    if (!notes.length) return setEmpty(notesList, empty('inbox'));
    reconcile(notesList, notes, {
      key: (n) => n.id,
      sig: (n) => [n.title, n.excerpt, n.createdAt?.seconds].join('|'),
      render: (n) => h('article.item', h('a.item-main', { href: `/@${profile.username}/${n.id}` }, h('h3', n.title || 'Untitled note'), n.excerpt ? h('p', n.excerpt) : null, h('div.meta', timeBadge(n.createdAt ?? n.updatedAt)))),
    });
  }, (err) => setEmpty(notesList, h('p.muted', err.message)));

  function drawFiles() {
    let shown = fileQuery ? filesAll.filter((f) => f.name.toLowerCase().includes(fileQuery)) : filesAll;
    if (sharedFileOn) shown = filesAll.filter((f) => f.id === sharedFile); // single shared file
    const label = sharedFileOn ? (shown[0]?.name || 'Shared file') : fileQuery;
    filterChip.hidden = tabFiles.classList.contains('active') ? !label : true;
    fill(filterChip, icon(sharedFileOn ? 'link' : 'search', 13), label, h('button', { type: 'button', 'aria-label': 'Clear filter', onclick: () => { fileQuery = ''; sharedFileOn = false; history.replaceState({}, '', `/@${profile.username}?tab=files`); drawFiles(); } }, icon('x', 13)));
    if (!shown.length) return setEmpty(filesList, empty('inbox'));
    reconcile(filesList, shown, { key: (f) => f.id, sig: (f) => [f.name, f.size, f.createdAt?.seconds, f.visibility].join('|'), render: (f) => fileRow(f, { username: profile.username }) });
  }
  const unsubFiles = listenPublicFiles(profile.uid, (files) => {
    filesAll = files;
    filesCount.textContent = files.length;
    drawFiles();
  }, (err) => setEmpty(filesList, h('p.muted', err.message)));

  return () => { unsubNotes(); unsubFiles(); cov.stop(); clearPublicScope(); };
}
