import { h, toast, setTitle, timeAgo, confirmDialog, spinner, shareUrl } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { listenMyNotes, deleteNote } from '../lib/db.js';
import { copyText } from '../lib/clipboard.js';

export default function dashboard(app) {
  setTitle('My notes');
  const { profile, user } = state;
  const main = shell(app);
  const link = shareUrl(profile.username);
  const list = h('div.list', spinner());

  main.append(
    h('div.linkbar',
      h('div', h('small', 'Your link'), h('code', location.host + '/@', h('b', profile.username))),
      h('div.row', h('button.btn.btn-outline.btn-sm', { onclick: () => copyText(link, 'Link copied') }, icon('copy', 15), 'Copy'), h('a.btn.btn-outline.btn-sm', { href: '/@' + profile.username }, icon('external', 15), 'Open'))),
    h('h1.page-title', 'My notes'),
    list
  );

  const row = (n) => {
    const url = `/@${profile.username}/${n.id}`;
    return h('article.item',
      h('a.item-main', { href: url },
        h('h3', n.title || 'Untitled note'),
        h('p', n.excerpt || 'No text'),
        h('div.meta', h('span.badge' + (n.visibility === 'public' ? '.on' : ''), icon(n.visibility === 'public' ? 'globe' : 'lock', 12), n.visibility === 'public' ? 'Public' : 'Private'), h('span', timeAgo(n.updatedAt)))),
      h('div.item-actions',
        h('button.icon-btn', { title: 'Copy note link', 'aria-label': 'Copy note link', onclick: () => copyText(location.origin + url, 'Note link copied') }, icon('link', 17)),
        h('a.icon-btn', { href: '/edit/' + n.id, title: 'Edit', 'aria-label': 'Edit' }, icon('edit', 17)),
        h('button.icon-btn', { title: 'Delete', 'aria-label': 'Delete', onclick: async () => {
          if (!(await confirmDialog({ title: 'Delete this note?', message: 'It will be removed permanently and its link will stop working.', confirmText: 'Delete', danger: true }))) return;
          try { await deleteNote(n.id); toast('Note deleted', 'success'); } catch (e) { toast(e.message, 'error'); }
        } }, icon('trash', 17))));
  };

  return listenMyNotes(user.uid, (notes) => {
    if (!notes.length) return list.replaceChildren(h('div.empty', h('p', 'No notes yet.'), h('a.btn.btn-primary', { href: '/new' }, icon('plus', 16), 'Write your first note')));
    list.replaceChildren(...notes.map(row));
  }, (e) => list.replaceChildren(h('p.muted', 'Could not load notes: ' + e.message)));
}
