import { h, toast, onOutside, shareUrl } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { state } from '../lib/state.js';
import { logout } from '../lib/auth.js';
import { navigate } from '../router.js';
import { getTheme, cycleTheme, resolved, onTheme } from '../lib/theme.js';

const THEME_META = { light: ['sun', 'Light'], dark: ['moon', 'Dark'], system: ['laptop', 'System'] };

/** Round 3D button that cycles light → dark → system. Safe to use on any page. */
export function themeToggle() {
  const btn = h('button.theme-btn', { type: 'button' });
  const draw = () => {
    const t = getTheme();
    const [ic, label] = THEME_META[t];
    btn.replaceChildren(icon(ic, 18));
    btn.title = `Theme: ${label} (click to change)`;
    btn.setAttribute('aria-label', btn.title);
    btn.dataset.mode = resolved(t);
  };
  btn.addEventListener('click', () => { cycleTheme(); });
  draw();
  const off = onTheme(draw);
  new MutationObserver(() => { if (!btn.isConnected) off(); }).observe(document.body, { childList: true, subtree: true });
  return btn;
}

export function avatar(profile, size = 36) {
  const initial = (profile?.displayName || profile?.username || '?').trim().charAt(0).toUpperCase();
  const box = h('span.avatar', { style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px` });
  if (profile?.photoURL) {
    const img = h('img', { src: profile.photoURL, alt: '', referrerpolicy: 'no-referrer', loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(initial));
    box.append(img);
  } else box.append(initial);
  return box;
}

function userMenu() {
  const { profile, user } = state;
  const wrap = h('div.menu-wrap');
  const btn = h('button.avatar-btn', { 'aria-label': 'Account menu' }, avatar(profile || { displayName: user.displayName, photoURL: user.photoURL }, 34));
  let menu = null;
  const close = () => (menu?.remove(), (menu = null));
  btn.addEventListener('click', () => {
    if (menu) return close();
    const item = (ic, text, fn) => h('button.menu-item', { onclick: () => (close(), fn()) }, icon(ic, 16), text);
    menu = h('div.menu',
      h('div.menu-head', h('strong', profile?.displayName || user.displayName || 'Account'), h('span.muted', profile?.username ? '@' + profile.username : user.email)),
      item('notes', 'My notes', () => navigate('/dashboard')),
      item('user', 'Profile', () => navigate('/profile')),
      profile?.username ? item('globe', 'My public page', () => navigate('/@' + profile.username)) : null,
      item('logout', 'Sign out', async () => { await logout(); navigate('/'); }));
    wrap.append(menu);
    onOutside(wrap, close);
  });
  wrap.append(btn);
  return wrap;
}

/** Page shell: header + <main>. Returns <main>. */
export function shell(app, { narrow = false } = {}) {
  const { user } = state;
  const header = h('header.topbar', h('div.topbar-inner',
    h('a.brand', { href: user ? '/dashboard' : '/' }, h('span.logo', 'EUB'), h('span', 'Notes')),
    h('nav.topbar-actions',
      themeToggle(),
      user ? h('a.btn.btn-primary.btn-sm', { href: '/new' }, icon('plus', 16), h('span.hide-xs', 'New note')) : h('a.btn.btn-outline.btn-sm', { href: '/' }, 'Sign in'),
      user ? userMenu() : null)));
  const main = h('main.page' + (narrow ? '.page-narrow' : ''));
  app.replaceChildren(header, main);
  return main;
}
