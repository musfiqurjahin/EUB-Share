/**
 * ============================================================================
 *  main.js — app entry point (the first file that runs).
 *  1. loads styles + theme   2. starts Firebase auth   3. starts the router
 *  Re-renders the current page whenever the user signs in or out.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — FLOW: index.html → main.js → initAuth() (auth.js) → router renders the page for the URL.
 * Whenever the signed-in user changes, the current page is rendered again (see subscribe below).
 * TO ADD A GLOBAL FEATURE (e.g. a keyboard shortcut): register it here once.
 */
import './style.css';
import './lib/theme.js';
import { initAuth } from './lib/auth.js';
import { subscribe, state } from './lib/state.js';
import { initRouter, render } from './router.js';
import { spinner } from './lib/ui.js';

const app = document.getElementById('app');
app.replaceChildren(spinner());

initRouter();

(async () => {
  await initAuth();
  await render();

  // Re-render when the user signs in / out (not on every profile tweak).
  let lastUid = state.user?.uid ?? null;
  subscribe((s) => {
    const uid = s.user?.uid ?? null;
    if (uid !== lastUid) {
      lastUid = uid;
      render();
    }
  });
})();

// header gets a soft shadow once the page is scrolled
addEventListener('scroll', () => document.querySelector('.topbar')?.classList.toggle('scrolled', scrollY > 6), { passive: true });
