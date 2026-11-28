/**
 * ============================================================================
 *  theme.js — light / dark / system theme.
 *  Choice is saved in localStorage ("eub-theme") and applied as <html data-theme="…">.
 *  Colours for each theme are the CSS variables in style.css.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — TO ADD A THEME: add its tokens as [data-theme='name'] in style.css and include it in cycleTheme()'s order.
 */
/** Theme: 'light' | 'dark' | 'system'. Saved in localStorage, applied via <html data-theme>. */
const KEY = 'eub-theme';
const mq = window.matchMedia('(prefers-color-scheme: dark)');
const subs = new Set();

export const getTheme = () => {
  try { return localStorage.getItem(KEY) || 'system'; } catch { return 'system'; }
};
export const resolved = (t = getTheme()) => (t === 'system' ? (mq.matches ? 'dark' : 'light') : t);

export function applyTheme(t = getTheme()) {
  const r = resolved(t);
  document.documentElement.dataset.theme = r;
  document.documentElement.style.colorScheme = r;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', r === 'dark' ? '#17150f' : '#e4572e');
  subs.forEach((fn) => fn(t, r));
}

export function setTheme(t) {
  const root = document.documentElement;
  root.classList.add('theme-anim');
  clearTimeout(setTheme._t);
  setTheme._t = setTimeout(() => root.classList.remove('theme-anim'), 500);
  try { localStorage.setItem(KEY, t); } catch { /* private mode */ }
  applyTheme(t);
}

/** light → dark → system → light … */
export const cycleTheme = () => {
  const order = ['light', 'dark', 'system'];
  const next = order[(order.indexOf(getTheme()) + 1) % 3];
  setTheme(next);
  return next;
};

export const onTheme = (fn) => (subs.add(fn), () => subs.delete(fn));
mq.addEventListener?.('change', () => getTheme() === 'system' && applyTheme());
applyTheme();
