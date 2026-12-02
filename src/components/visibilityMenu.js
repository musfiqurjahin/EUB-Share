/**
 * ============================================================================
 *  visibilityMenu.js — Public / Private dropdown for a note tile
 * ============================================================================
 *  visibilityMenu(note) → a small pill button ("Public ▾" / "Private ▾").
 *  Click → menu with the two choices; picking one saves instantly (only the
 *  `visibility` field is written, so the posted time is never touched).
 *  The dashboard list is live, so the tile updates by itself after saving.
 */
/**
 * HOW TO EXTEND — Add a choice to OPTIONS (and allow it in firestore.rules + db.js setVisibility if it is a new value).
 */
import { h, toast, onOutside } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { setVisibility } from '../lib/db.js';

const OPTIONS = [
  { value: 'public', label: 'Public', icon: 'globe', hint: 'Shown on your profile, anyone with the link can read it' },
  { value: 'private', label: 'Private', icon: 'lock', hint: 'Only you can see it' },
];

export function visibilityMenu(note) {
  const cur = OPTIONS.find((o) => o.value === note.visibility) || OPTIONS[1];
  const btn = h('button.badge.vis-btn' + (cur.value === 'public' ? '.on' : ''), {
    type: 'button', title: 'Change who can see this note', 'aria-haspopup': 'menu',
  }, icon(cur.icon, 13), cur.label, icon('down', 12));
  let pop = null, stop = null;

  const close = () => { stop?.(); stop = null; pop?.remove(); pop = null; };

  const choose = async (opt) => {
    close();
    if (opt.value === note.visibility) return;
    btn.disabled = true;
    try {
      await setVisibility(note.id, opt.value);
      toast(opt.value === 'public' ? 'Note is now public' : 'Note is now private', 'success');
    } catch (e) {
      toast(e.message || 'Could not change visibility', 'error');
      btn.disabled = false;
    }
  };

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (pop) return close();
    pop = h('div.vis-pop', { role: 'menu' }, OPTIONS.map((o) =>
      h('button.menu-item' + (o.value === cur.value ? '.sel' : ''), { type: 'button', role: 'menuitem', onclick: () => choose(o) },
        icon(o.icon, 17), h('span', h('b', o.label), h('small.muted', o.hint)), o.value === cur.value ? icon('check', 16) : null)));
    document.body.append(pop);
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
    const below = r.bottom + 6;
    pop.style.top = (below + pop.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - pop.offsetHeight - 6) : below) + 'px';
    stop = onOutside(pop, () => { pop?.remove(); pop = null; });
  });
  return btn;
}
