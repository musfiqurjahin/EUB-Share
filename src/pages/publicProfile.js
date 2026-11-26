import { h, setTitle, timeAgo, spinner, shareUrl } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell, avatar } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { getProfileByUsername, listenPublicNotes, normalizeUsername } from '../lib/db.js';
import { copyText } from '../lib/clipboard.js';
import { brandOf } from '../lib/social.js';
import { cover } from '../components/cover.js';
import { openLightbox } from '../lib/lightbox.js';
import notFound from './notFound.js';

export default async function publicProfile(app, [rawName]) {
  const name = normalizeUsername(rawName);
  const main = shell(app);
  main.append(spinner());

  let profile;
  try {
    profile = await getProfileByUsername(name);
  } catch (e) {
    return notFound(app, [], { title: 'Could not load profile', message: e.message });
  }
  if (!profile) return notFound(app, [], { title: 'Profile not found', message: `We couldn’t find @${name}. The link may be wrong, or this profile is private.` });
  if (rawName !== name) history.replaceState({}, '', '/@' + name);

  setTitle(profile.displayName);
  const mine = state.user?.uid === profile.uid;
  const list = h('div.list');

  const av = avatar(profile, 112);
  const avImg = av.querySelector('img');
  let avWrap = av;
  if (profile.photoURL && avImg) {
    avWrap = h('button.avatar-zoom', { type: 'button', title: 'View profile photo', 'aria-label': 'View profile photo', onclick: () => openLightbox([{ src: profile.photoURL, name: `${profile.username}-photo`, caption: profile.displayName }], 0, { origin: avImg }) }, av);
  }
  const cov = cover(profile.coverURL || '', { name: profile.username });

  main.replaceChildren(
    h('section.card.profile-card',
      cov.el,
      h('div.profile-head',
      h('div.profile-avatar', avWrap),
      h('div.profile-info',
        h('h1', null, profile.displayName),
        h('div.profile-handle', '@' + profile.username, profile.isPublic === false ? h('span.badge.priv', icon('lock', 12), 'Private — only you can see this') : null),
        profile.bio ? h('p.profile-bio', null, profile.bio) : null,
        (profile.links || []).length
          ? h('div.social-icons', (profile.links || []).map((l) => {
              if (!/^(https?:|mailto:)/i.test(l.url)) return null;
              const b = brandOf(l.url);
              return h('a.social-ico.b-' + b.icon, { href: l.url, target: '_blank', rel: 'noopener noreferrer nofollow', title: b.label + (b.icon === 'globe' ? '' : ''), 'aria-label': b.label }, icon(b.icon, 20));
            }))
          : null),
      h('div.profile-actions',
        h('button.btn.btn-outline.btn-sm', { onclick: () => copyText(shareUrl(profile.username), 'Link copied') }, icon('copy', 15), 'Copy link'),
        mine ? h('a.btn.btn-outline.btn-sm', { href: '/profile' }, icon('edit', 15), 'Edit profile') : null,
        mine ? h('a.btn.btn-primary.btn-sm', { href: '/new' }, icon('plus', 15), 'New note') : null))),
    h('h2.section-title', 'Notes'),
    list
  );
  list.append(spinner());

  const unsub = listenPublicNotes(
    profile.uid,
    (notes) => {
      if (!notes.length) {
        list.replaceChildren(h('div.empty', h('p', mine ? 'No public notes yet. A new public note appears here instantly.' : 'No public notes yet.')));
        return;
      }
      list.replaceChildren(...notes.map((n) => h('article.item', h('a.item-main', { href: `/@${profile.username}/${n.id}` }, h('h3', n.title || 'Untitled note'), h('p', n.excerpt || ''), h('div.meta', h('span', timeAgo(n.updatedAt)))))));
    },
    (err) => list.replaceChildren(h('p.muted', null, 'Could not load notes: ' + err.message))
  );
  return () => { unsub(); cov.stop(); };
}
