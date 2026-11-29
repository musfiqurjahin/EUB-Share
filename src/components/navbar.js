/**
 * ============================================================================
 *  navbar.js — top bar shared by all pages (+ avatar and theme-toggle widgets)
 * ============================================================================
 *  shell(app, {narrow})   → renders header + <main> and returns <main>
 *  avatar(profile, size)  → round profile picture (falls back to the initial)
 *  themeToggle()          → the sun/moon/laptop button (light → dark → system)
 *
 *  Top bar = logo · icon links (Notes, Files) · search · theme · avatar menu.
 *  ("New note" lives in the Notes page now.)
 *  Edit NAV below to add / remove a top-bar link.
 */
/**
 * HOW TO EXTEND — TO ADD A TOP-BAR LINK: add [path, iconName, label] to NAV. TO ADD A MENU ENTRY: add an item(...) in userMenu().
 */
import { h, onOutside } from '../lib/ui.js';
import { BRAND } from '../config.js';
import { icon } from '../lib/icons.js';
import { state } from '../lib/state.js';
import { logout } from '../lib/auth.js';
import { navigate } from '../router.js';
import { headerSearch } from './headerSearch.js';
import { siteFooter } from './footer.js';
import { getTheme, cycleTheme, resolved, onTheme } from '../lib/theme.js';
import { verifiedBadge } from './verifiedBadge.js';
import { announcementBar } from './announcement.js';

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

/** Top-bar links: [path, icon name, label]. Labels are hidden on phones (icon only). */
const NAV = [
  ['/dashboard', 'notes', 'Notes'],
  ['/files', 'folder', 'Files'],
];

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
      h('div.menu-head', h('strong', profile?.displayName || user.displayName || 'Account', verifiedBadge(profile, { size: 15 })), h('span.muted', profile?.username ? '@' + profile.username : user.email)),
      item('dashboard', 'Dashboard', () => navigate('/dashboard')),
      item('user', 'Profile', () => navigate('/profile')),
      item('shield', profile?.verified ? 'Verified student' : 'Get verified', () => navigate('/verifying')),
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
  const path = location.pathname;
  const header = h('header.topbar', h('div.topbar-inner',
    h('a.brand', { href: user ? '/dashboard' : '/', 'aria-label': BRAND.appName }, h('span.logo', BRAND.logo)),
    user ? h('nav.topnav', NAV.map(([href, ic, label]) =>
      h('a.nav-ico' + (path === href ? '.active' : ''), { href, title: label, 'aria-label': label }, icon(ic, 19), h('span.lbl', null, label)))) : null,
    h('div.topbar-actions',
      headerSearch(),
      themeToggle(),
      user ? null : h('a.btn.btn-outline.btn-sm', { href: '/' }, 'Sign in'),
      user ? userMenu() : null)));
  const main = h('main.page' + (narrow ? '.page-narrow' : ''));
  const announce = h('div.announce-slot'); // admin announcement (empty when none)
  app.replaceChildren(header, announce, main, siteFooter()); // footer sits below every page
  announcementBar(announce);
  return main;
}
