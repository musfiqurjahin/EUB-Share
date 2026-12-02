/**
 * ============================================================================
 *  imageSlot.js — the placement suggestions shown while an image is being dragged
 * ============================================================================
 *  A ProseMirror plugin that draws a block (a decoration, not real content) where the dragged image would land.
 *  The block offers THREE inline suggestions side by side — Left · Center · Right — like a dropdown; the one under
 *  the pointer is highlighted and is what you get when you let go. Because the block takes real space, the text
 *  moves apart live. imageView.js sets / clears it with
 *     tr.setMeta(slotKey, {pos, align, canWrap, height} | null).
 */
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const slotKey = new PluginKey('imageSlot');

const OPTIONS = [
  { align: 'left', title: 'Left', note: 'own line · text stays below' },
  { align: 'center', title: 'Center', note: 'own line · text stays below' },
  { align: 'right', title: 'Right', note: 'own line · text stays below' },
];

export function imageSlotPlugin() {
  return new Plugin({
    key: slotKey,
    state: {
      init: () => null,
      apply(tr, value) {
        const meta = tr.getMeta(slotKey);
        return meta !== undefined ? meta : value;
      },
    },
    props: {
      decorations(state) {
        const s = slotKey.getState(state);
        if (!s || s.pos > state.doc.content.size) return null;
        const el = document.createElement('div');
        el.className = 'img-slot';
        el.style.height = Math.min(220, Math.max(76, s.height)) + 'px';
        for (const o of OPTIONS) {
          const z = document.createElement('div');
          z.className = 'zone' + (o.align === s.align ? ' on' : '');
          const t = document.createElement('b');
          t.textContent = (o.align === s.align ? '✓ ' : '') + o.title;
          const n = document.createElement('small');
          n.textContent = o.note;
          z.append(t, n);
          el.append(z);
        }
        return DecorationSet.create(state.doc, [
          Decoration.widget(s.pos, el, { side: -1, ignoreSelection: true, key: `slot-${s.pos}-${s.align}-${s.canWrap ? 1 : 0}` }),
        ]);
      },
    },
  });
}
