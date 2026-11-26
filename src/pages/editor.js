import { h, toast, setTitle, spinner, formatBytes } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { state } from '../lib/state.js';
import { getNote, saveNote, newNoteId, MAX_DOC_BYTES } from '../lib/db.js';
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
  const stateLabel = h('span.save-state', null, isNew ? 'New note' : 'All changes saved');
  const visSel = h('select.select.vis-pick', { 'aria-label': 'Visibility', onchange: (e) => ((visibility = e.target.value), markDirty()) },
    ...VIS.map(([v, label]) => h('option', { value: v, selected: v === visibility }, label)));
  const saveBtn = h('button.btn.btn-primary.btn-sm', { onclick: save }, icon('save', 15), 'Save');
  const backHref = isNew ? '/dashboard' : `/@${profile.username}/${noteId}`;

  const top = h('div.editor-top',
    h('div.editor-top-inner',
      h('a.btn.btn-ghost.btn-sm.btn-icon', { href: backHref, 'aria-label': 'Back', title: 'Back' }, icon('back', 18)),
      h('div.grow', h('strong', null, isNew ? 'New note' : 'Edit note'), stateLabel),
      visSel, saveBtn));

  /* ---------------------------------------------------------- body */
  const titleInput = h('input.title-input', { type: 'text', placeholder: 'Untitled note', maxlength: 200, value: existing?.title || '', 'aria-label': 'Title', oninput: () => markDirty() });
  const mount = h('div');
  const paper = h('div.paper', titleInput, mount);
  const wrap = h('div.editor-wrap', paper);

  const meterBar = h('i');
  const meterText = h('span');
  const meter = h('div.meter', h('span', null, 'Note size'), h('div.meter-bar', meterBar), meterText);
  const wordCount = h('span');
  const foot = h('div.editor-foot', h('div.editor-foot-inner', wordCount, meter));

  const fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => (addImages(e.target.files), (e.target.value = '')) });

  const toolbarHost = h('div.tb');
  top.append(toolbarHost);
  app.replaceChildren(top, wrap, foot, fileInput);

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

  /* ---------------------------------------------------------- helpers */
  function markDirty() {
    if (!loaded) return;
    dirty = true;
    stateLabel.textContent = 'Unsaved changes';
  }

  let meterTimer;
  function updateMeter() {
    clearTimeout(meterTimer);
    meterTimer = setTimeout(() => {
      const bytes = new TextEncoder().encode(editor.getHTML()).length;
      const pct = Math.min(100, (bytes / MAX_DOC_BYTES) * 100);
      meterBar.style.width = pct + '%';
      meterText.textContent = `${formatBytes(bytes)} / ${formatBytes(MAX_DOC_BYTES)}`;
      meter.className = 'meter' + (bytes > MAX_DOC_BYTES ? ' over' : pct > 75 ? ' warn' : '');
      const words = editor.getText().trim().split(/\s+/).filter(Boolean).length;
      wordCount.textContent = `${words} word${words === 1 ? '' : 's'}`;
    }, 120);
  }

  async function addImages(fileList) {
    const files = [...fileList].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return toast('Please choose an image file.', 'error');
    toast(`Adding ${files.length} image${files.length > 1 ? 's' : ''}…`, 'info', 1200);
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
      await saveNote({ id: noteId, uid: user.uid, title, html, visibility, isNew });
      isNew = false;
      dirty = false;
      setLeaveGuard(null);
      toast('Note saved', 'success');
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
  setLeaveGuard(() => !dirty || confirm('You have unsaved changes. Leave without saving?'));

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
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('beforeunload', onBeforeUnload);
    setLeaveGuard(null);
    editor.destroy();
  };
}
