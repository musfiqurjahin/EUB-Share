import { state } from './lib/state.js';

/**
 * A very small History-API router.
 *   /                    login (email + Google)
 *   /dashboard           my notes
 *   /new  /edit/:id      editor
 *   /profile             profile + username settings
 *   /@username           public profile  (the link you share)
 *   /@username/:noteId   public note
 */
const routes = [
  { re: /^\/?$/, load: () => import('./pages/login.js') },
  { re: /^\/dashboard\/?$/, load: () => import('./pages/dashboard.js'), auth: true },
  { re: /^\/new\/?$/, load: () => import('./pages/editor.js'), auth: true },
  { re: /^\/edit\/([A-Za-z0-9]+)\/?$/, load: () => import('./pages/editor.js'), auth: true },
  { re: /^\/profile\/?$/, load: () => import('./pages/profile.js'), auth: true },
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
