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
