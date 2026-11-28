/**
 * ============================================================================
 *  /new  and  /edit/:id — the note editor
 * ============================================================================
 *  Rich-text editor built on TipTap (loaded lazily so other pages stay small).
 *    toolbar            → src/editor/toolbar.js   (add / remove formatting buttons)
 *    allowed formats    → src/editor/extensions.js
 *    HTML clean-up      → src/lib/sanitize.js     (strips anything unsafe on save/load)
 *    saving             → src/lib/db.js saveNote()   (NO size limit: long notes are split into pieces)
 *  Ctrl/Cmd+S saves; leaving with unsaved changes asks first.
 */
/**
 * HOW TO EXTEND — Autosave is NOT used on purpose: Ctrl/Cmd+S or the Save button writes the note (db.saveNote).
 */
import { h, toast, setTitle, spinner, formatBytes } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { state } from '../lib/state.js';
import { getNote, saveNote, newNoteId } from '../lib/db.js';
import { compressImage } from '../lib/image.js';
import { sanitizeNoteHtml } from '../lib/sanitize.js';
import { navigate, setLeaveGuard } from '../router.js';
import notFound from './notFound.js';

const VIS = [
  ['public', 'Public'],
  ['private', 'Private'],
];

export default async function editorPage(app, [id]) {
  const { user, profile } = state;
  let isNew = !id;
  const noteId = id || newNoteId();
  app.replaceChildren(spinner());

  let existing = null;
  if (id) {
    try {
      existing = await getNote(id);
    } catch (e) {
      return notFound(app, [], { title: 'Could not load note', message: e.message });
    }
    if (!existing || existing.uid !== user.uid) return notFound(app, [], { title: 'Note not found', message: 'You can only edit your own notes.' });
  }

  // Load the editor code only on this page (keeps the rest of the app small).
  const [{ Editor }, { buildExtensions }, { createToolbar }] = await Promise.all([
    import('@tiptap/core'),
    import('../editor/extensions.js'),
    import('../editor/toolbar.js'),
  ]);

  setTitle(isNew ? 'New note' : 'Edit note');
  let dirty = false;
  let loaded = false;
  let visibility = existing?.visibility === 'private' ? 'private' : 'public';

  /* ---------------------------------------------------------- top bar */
  const stateLabel = h('span.save-state', null, isNew ? 'New' : 'Saved');
  const visSel = h('select.select.vis-pick', { 'aria-label': 'Visibility', onchange: (e) => ((visibility = e.target.value), markDirty()) },
    ...VIS.map(([v, label]) => h('option', { value: v, selected: v === visibility }, label)));
  const saveBtn = h('button.btn.btn-primary.btn-sm', { onclick: save }, icon('save', 15), 'Save');
  const backHref = isNew ? '/dashboard' : `/@${profile.username}/${noteId}`;

  // ☰ button: opens / closes the FORMAT SIDEBAR (docked on desktop, slide-in drawer on phones)
  const sideToggle = h('button.btn.btn-outline.btn-sm.btn-icon', { type: 'button', 'aria-label': 'Format options', title: 'Format options', 'aria-expanded': 'false', onclick: () => setSide(!sideOpen) }, icon('panel', 18));

  const top = h('div.editor-top',
    h('div.editor-top-inner',
      sideToggle,
      h('a.btn.btn-ghost.btn-sm.btn-icon', { href: backHref, 'aria-label': 'Back', title: 'Back' }, icon('back', 18)),
      h('div.grow', stateLabel),
      visSel, saveBtn));

  /* ---------------------------------------------------------- body */
  const titleInput = h('input.title-input', { type: 'text', placeholder: 'Add title', maxlength: 200, value: existing?.title || '', 'aria-label': 'Title', oninput: () => markDirty() });
  const mount = h('div');
  // the TITLE lives in the header now (see below); the page itself is 100% writing space
  const paper = h('div.paper', mount);
  top.querySelector('.grow').prepend(titleInput);
  const wrap = h('div.editor-wrap', paper);

  // footer: word count + current size (information only — there is no limit)
  const meterText = h('span');
  const wordCount = h('span');
  const foot = h('div.editor-foot', h('div.editor-foot-inner', wordCount, meterText));

  const fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => (addImages(e.target.files), (e.target.value = '')) });

  /* ------------------------------------------------ layout
     top bar (sticky) ─ quick strip
     ┌──────────────┬───────────────────────────┐
     │ format       │  the page (title + text)   │   desktop: sidebar docked on the left
     │ sidebar      │                            │   phone:   sidebar is a slide-in drawer
     └──────────────┴───────────────────────────┘
     footer (word count / size) fixed at the bottom */
  const toolbarHost = h('div.tb');
  const quickHost = h('div.quick-host');
  top.append(quickHost);

  const side = h('aside.editor-side', { 'aria-label': 'Format options' },
    h('div.side-scroll',
      h('div.side-head', icon('type', 16), 'Format', h('button.icon-btn.side-close', { type: 'button', 'aria-label': 'Close format options', onclick: () => setSide(false) }, icon('x', 18))),
      toolbarHost,
      h('button.btn.btn-primary.btn-block.side-done', { type: 'button', onclick: () => setSide(false) }, icon('check', 16), 'Done')));
  const backdrop = h('div.side-backdrop', { onclick: () => setSide(false) });
  const body = h('div.editor-body', side, h('div.editor-main', wrap));
  app.replaceChildren(top, body, foot, backdrop, fileInput);

  /* sidebar open/closed state: remembered on desktop, always starts closed on phones */
  const desktop = matchMedia('(min-width: 960px)');
  const SIDE_KEY = 'eub-editor-side';
  const savedOpen = () => { try { return localStorage.getItem(SIDE_KEY) !== '0'; } catch { return true; } };
  let sideOpen = desktop.matches ? savedOpen() : false;
  function setSide(open, remember = true) {
    sideOpen = open;
    body.classList.toggle('side-open', open);
    top.classList.toggle('side-open', open);
    backdrop.classList.toggle('show', open && !desktop.matches);
    sideToggle.classList.toggle('active', open);
    sideToggle.setAttribute('aria-expanded', String(open));
    if (remember && desktop.matches) { try { localStorage.setItem(SIDE_KEY, open ? '1' : '0'); } catch { /* private mode */ } }
  }
  const onBreakpoint = () => setSide(desktop.matches ? savedOpen() : false, false);
  desktop.addEventListener('change', onBreakpoint);
  setSide(sideOpen, false);

  // keep --top-h equal to the real height of the top bar so the sidebar sticks right below it
  const syncTop = () => document.documentElement.style.setProperty('--top-h', top.offsetHeight + 'px');
  const topObserver = new ResizeObserver(syncTop);
  topObserver.observe(top);
  syncTop();

  /* ---------------------------------------------------------- editor */
  const editor = new Editor({
    element: mount,
    extensions: buildExtensions(),
    content: existing ? sanitizeNoteHtml(existing.html) : '',
    autofocus: false,
    editorProps: {
      attributes: { class: 'prose', spellcheck: 'true' },
      handlePaste: (_v, e) => {
        const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
        if (!files.length) return false;
        e.preventDefault();
        addImages(files);
        return true;
      },
      handleDrop: (_v, e) => {
        const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
        if (!files.length) return false;
        e.preventDefault();
        addImages(files);
        return true;
      },
    },
    onUpdate: () => {
      if (loaded) markDirty();
      updateMeter();
    },
  });

  const toolbar = createToolbar(editor, { pickImages: () => fileInput.click() });
  toolbarHost.append(toolbar.el);
  quickHost.append(toolbar.quick);

  /* ---------------------------------------------------------- helpers */
  function markDirty() {
    if (!loaded) return;
    dirty = true;
    stateLabel.textContent = 'Unsaved';
  }

  let meterTimer;
  function updateMeter() {
    clearTimeout(meterTimer);
    meterTimer = setTimeout(() => {
      meterText.textContent = formatBytes(new TextEncoder().encode(editor.getHTML()).length);
      const words = editor.getText().trim().split(/\s+/).filter(Boolean).length;
      wordCount.textContent = `${words} w`;
    }, 120);
  }

  async function addImages(fileList) {
    const files = [...fileList].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return toast('Images only.', 'error');
    
    for (const f of files) {
      try {
        const src = await compressImage(f);
        editor.chain().focus().insertContent([{ type: 'image', attrs: { src } }, { type: 'paragraph' }]).run();
      } catch (e) {
        toast(e.message, 'error');
      }
    }
  }

  async function save() {
    const html = editor.getHTML();
    const title = titleInput.value.trim();
    if (editor.isEmpty && !title) return toast('Write a title or some content first.', 'error');
    saveBtn.disabled = true;
    stateLabel.textContent = 'Saving…';
    try {
      await saveNote({ id: noteId, uid: user.uid, title, html, visibility, isNew, prevParts: existing?.parts || 1 });
      if (existing) existing.parts = Math.max(1, Math.ceil(html.length / 250000));
      isNew = false;
      dirty = false;
      setLeaveGuard(null);
      toast('Saved', 'success');
      navigate(`/@${profile.username}/${noteId}`);
    } catch (e) {
      console.error(e);
      stateLabel.textContent = 'Not saved';
      toast(e.code === 'permission-denied' ? 'Permission denied — publish firestore.rules first.' : e.message, 'error', 6000);
    } finally {
      saveBtn.disabled = false;
    }
  }

  /* ---------------------------------------------------------- wiring */
  const onKey = (e) => {
    if (e.key === 'Escape' && sideOpen && !desktop.matches) setSide(false); // Esc closes the phone drawer
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  };
  const onBeforeUnload = (e) => {
    if (dirty) (e.preventDefault(), (e.returnValue = ''));
  };
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', onBeforeUnload);
  setLeaveGuard(() => !dirty || confirm('Leave without saving?'));

  titleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') (e.preventDefault(), editor.commands.focus('start'));
  });
  paper.addEventListener('click', (e) => {
    if (e.target === paper || e.target === mount) editor.commands.focus('end');
  });

  updateMeter();
  loaded = true;
  if (isNew) titleInput.focus();

  return () => {
    clearTimeout(meterTimer);
    topObserver.disconnect();
    desktop.removeEventListener('change', onBreakpoint);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('beforeunload', onBeforeUnload);
    setLeaveGuard(null);
    editor.destroy();
  };
}
