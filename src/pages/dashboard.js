/**
 * ============================================================================
 *  /dashboard — my notes
 * ============================================================================
 *  Live list (updates instantly when a note is saved from another device).
 *  Each row: title · excerpt · public/private badge · quick actions
 *  (copy link, edit, delete). The slim bar on top holds the share link.
 */
/**
 * HOW TO EXTEND — Rows are drawn with reconcile() so a save never re-renders unchanged rows.
 */
import { h, toast, setTitle, timeBadge, confirmDialog, spinner, shareUrl, reconcile, setEmpty } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { listenMyNotes, deleteNote } from '../lib/db.js';
import { copyText } from '../lib/clipboard.js';
import { visibilityMenu } from '../components/visibilityMenu.js';

export default function dashboard(app) {
  setTitle('Notes');
  const { profile, user } = state;
  const main = shell(app);
  const link = shareUrl(profile.username);
  const count = h('span.chip');
  const list = h('div.list', spinner());

  main.append(
    // slim share-link bar: icon · link · copy · open
    h('div.linkbar',
      icon('link', 16),
      h('code', location.host + '/@', h('b', profile.username)),
      h('div.row',
        h('button.icon-btn', { title: 'Copy link', 'aria-label': 'Copy link', onclick: () => copyText(link, 'Link copied') }, icon('copy', 17)),
        h('a.icon-btn', { href: '/@' + profile.username, title: 'Open public page', 'aria-label': 'Open public page' }, icon('external', 17)))),
    h('div.page-head', h('h1.page-title', icon('notes', 24), 'Notes'), count,
      h('a.btn.btn-primary.btn-sm', { href: '/new' }, icon('plus', 15), 'New')),
    list
  );

  // one note row
  const row = (n) => {
    const url = `/@${profile.username}/${n.id}`;
        return h('article.item',
      h('a.item-main', { href: url },
        h('h3', n.title || 'Untitled note'),
        n.excerpt ? h('p', n.excerpt) : null,
        h('div.meta', timeBadge(n.createdAt ?? n.updatedAt))), // posted time — editing a note never changes it
      h('div.item-actions',
        visibilityMenu(n),
        h('button.icon-btn', { title: 'Copy note link', 'aria-label': 'Copy note link', onclick: () => copyText(location.origin + url, 'Link copied') }, icon('link', 17)),
        h('a.icon-btn', { href: '/edit/' + n.id, title: 'Edit', 'aria-label': 'Edit' }, icon('edit', 17)),
        h('button.icon-btn.danger', { title: 'Delete', 'aria-label': 'Delete', onclick: async () => {
          if (!(await confirmDialog({ title: 'Delete note?', message: n.title || 'Untitled note', confirmText: 'Delete', danger: true }))) return;
          try { await deleteNote(n.id); toast('Deleted', 'success'); } catch (e) { toast(e.message, 'error'); }
        } }, icon('trash', 17))));
  };

  return listenMyNotes(user.uid, (notes) => {
    count.textContent = notes.length;
    if (!notes.length) return setEmpty(list, h('div.empty', icon('inbox', 30), h('p', 'No notes yet')));
    // reconcile = only new/changed rows are touched, so saving never makes the list flicker
    reconcile(list, notes, { key: (n) => n.id, sig: (n) => [n.title, n.excerpt, n.visibility, n.createdAt?.seconds].join('|'), render: row });
  }, (e) => setEmpty(list, h('p.muted', 'Could not load notes: ' + e.message)));
}
