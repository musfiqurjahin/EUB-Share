/**
 * HOW TO EXTEND — HOW IT WORKS: every <a href="/…"> click is intercepted (no page reload), the URL is matched against
 * `routes`, the page module is loaded lazily and called as page(app, params). A page may return a cleanup
 * function (unsubscribe Firestore listeners etc.) — it is called before the next page renders.
 * TO ADD A PAGE: 1) create src/pages/foo.js  2) add { re, load, auth } to `routes`  3) link to it (navbar NAV).
 */
import { state } from './lib/state.js';

/**
 * ============================================================================
 *  router.js — a very small History-API router (no library)
 * ============================================================================
 *  URL                   page file               who
 *  /                     pages/login.js          visitors (signed-in users are sent to /dashboard)
 *  /dashboard            pages/dashboard.js      me   — my notes
 *  /files                pages/files.js          me   — my files (upload section)
 *  /new  /edit/:id       pages/editor.js         me   — write a note
 *  /profile              pages/profile.js        me   — profile, cover, privacy, social links
 *  /verifying            pages/verifying.js      me   — request the blue verified-student badge
 *  /@username            pages/publicProfile.js  anyone — the link you share (tabs: Notes | Files)
 *  /@username/:noteId    pages/noteView.js       anyone — one note
 *
 *  To add a new page:  create pages/xyz.js (export default function(app, params)),
 *  then add one line to `routes` below. A page may return a cleanup function.
 *  `auth: true` means "only for signed-in users".
 */
const routes = [
  { re: /^\/?$/, load: () => import('./pages/login.js') },
  { re: /^\/dashboard\/?$/, load: () => import('./pages/dashboard.js'), auth: true },
  { re: /^\/files\/?$/, load: () => import('./pages/files.js'), auth: true },
  { re: /^\/new\/?$/, load: () => import('./pages/editor.js'), auth: true },
  { re: /^\/edit\/([A-Za-z0-9]+)\/?$/, load: () => import('./pages/editor.js'), auth: true },
  { re: /^\/profile\/?$/, load: () => import('./pages/profile.js'), auth: true },
  { re: /^\/verifying\/?$/, load: () => import('./pages/verifying.js') }, // verified-student badge request (shows a sign-in prompt when signed out)
  { re: /^\/@([A-Za-z0-9_]+)\/?$/, load: () => import('./pages/publicProfile.js') },
  { re: /^\/@([A-Za-z0-9_]+)\/([A-Za-z0-9]+)\/?$/, load: () => import('./pages/noteView.js') },
];

let cleanup = null;
let leaveGuard = null;
let renderToken = 0;
const root = () => document.getElementById('app');

/** Pages call this to block navigation (e.g. unsaved changes). Return true to allow. */
export const setLeaveGuard = (fn) => (leaveGuard = fn);

export function navigate(path, { replace = false } = {}) {
  if (leaveGuard && !leaveGuard()) return;
  leaveGuard = null;
  history[replace ? 'replaceState' : 'pushState']({}, '', path);
  render();
}

export async function render() {
  const token = ++renderToken;
  const path = location.pathname;
  cleanup?.();
  cleanup = null;

  let match = null;
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      match = { route: r, params: m.slice(1) };
      break;
    }
  }

  if (match?.route.auth && !state.user) return navigate('/', { replace: true });
  // Signed in but no username yet → send to profile setup first.
  if (match?.route.auth && state.user && state.profile && !state.profile.username && path !== '/profile') {
    return navigate('/profile?welcome=1', { replace: true });
  }
  if (match?.route.re.source === routes[0].re.source && state.user) return navigate('/dashboard', { replace: true });

  const app = root();
  window.scrollTo(0, 0);
  if (!match) {
    const mod = await import('./pages/notFound.js');
    if (token === renderToken) cleanup = (await mod.default(app, [])) || null;
    return;
  }
  const mod = await match.route.load();
  if (token !== renderToken) return;
  const result = await mod.default(app, match.params);
  if (token !== renderToken) return result?.();
  cleanup = result || null;
}

/** Intercept clicks on same-origin links so navigation stays inside the SPA. */
export function initRouter() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    e.preventDefault();
    navigate(url.pathname + url.search);
  });
  window.addEventListener('popstate', () => {
    leaveGuard = null;
    render();
  });
}
