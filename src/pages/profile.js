/**
 * ============================================================================
 *  /profile — everything about YOUR public identity
 * ============================================================================
 *  Sections (top → bottom):
 *    Link        username → your share link  (/@username)
 *    Privacy     Public / Private account    (private = "not found" for visitors)
 *    Profile     cover photo (default EUB-CSE banner if none), photo, name, bio
 *    Social      one dedicated slot per platform + extra websites
 *    Theme       light / dark / system (applies instantly)
 *  One "Save" button at the bottom stores all of it (theme is instant).
 *
 *  To add a social platform: add one object to SLOTS below (and its icon in
 *  src/lib/icons.js + brand colour in src/lib/social.js / style.css .b-xxx).
 */
/**
 * HOW TO EXTEND — Add a profile section by adding another h('section.card.form-card', …) in the mount block at the bottom.
 */
import { h, toast, setTitle, debounce, shareUrl, fill } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell, avatar } from '../components/navbar.js';
import { state } from '../lib/state.js';
import { refreshProfile } from '../lib/auth.js';
import { saveProfile, claimUsername, isUsernameAvailable, normalizeUsername, USERNAME_RE, RESERVED } from '../lib/db.js';
import { makeAvatar, makeCover } from '../lib/image.js';
import { cover } from '../components/cover.js';
import { openLightbox } from '../lib/lightbox.js';
import { navigate, setLeaveGuard } from '../router.js';
import { copyText } from '../lib/clipboard.js';
import { brandOf } from '../lib/social.js';
import { getTheme, setTheme } from '../lib/theme.js';
import { verifiedBadge } from '../components/verifiedBadge.js';

/** Dedicated social slots. `base` turns a plain handle ("jahin") into a full URL. */
const SLOTS = [
  { id: 'github', label: 'GitHub', icon: 'github', ph: 'github.com/you or just “you”', base: 'https://github.com/' },
  { id: 'linkedin', label: 'LinkedIn', icon: 'linkedin', ph: 'linkedin.com/in/you', base: 'https://www.linkedin.com/in/' },
  { id: 'facebook', label: 'Facebook', icon: 'facebook', ph: 'facebook.com/you', base: 'https://facebook.com/' },
  { id: 'twitter', label: 'X (Twitter)', icon: 'twitter', ph: 'x.com/you', base: 'https://x.com/' },
  { id: 'instagram', label: 'Instagram', icon: 'instagram', ph: 'instagram.com/you', base: 'https://instagram.com/' },
  { id: 'youtube', label: 'YouTube', icon: 'youtube', ph: 'youtube.com/@you', base: 'https://youtube.com/@' },
  { id: 'telegram', label: 'Telegram', icon: 'telegram', ph: 't.me/you', base: 'https://t.me/' },
  { id: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp', ph: 'wa.me/8801XXXXXXXXX', base: 'https://wa.me/' },
];
const SLOT_BY_ICON = Object.fromEntries(SLOTS.map((s) => [s.icon, s]));
const MAX_SITES = 3;

const suggest = (user) =>
  (user.email?.split('@')[0] || user.displayName || 'user').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20).padEnd(3, '0');

/** Accepts a full URL, a bare domain, or (for slots with a base) just a handle. Returns null if invalid. */
export function normalizeLink(raw, base) {
  let v = (raw || '').trim();
  if (!v) return null;
  if (base && !/[./:]/.test(v)) v = base + v.replace(/^@/, '');
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  try {
    const u = new URL(v);
    if (!u.hostname.includes('.')) return null;
    return u.href;
  } catch {
    return null;
  }
}

export default function profilePage(app) {
  setTitle('Profile');
  const { user, profile } = state;
  const welcome = new URLSearchParams(location.search).has('welcome') || !profile.username;
  const main = shell(app, { narrow: true });

  let photoURL = profile.photoURL || '';
  let coverURL = profile.coverURL || '';
  let isPublic = profile.isPublic !== false;
  let usernameOK = !!profile.username;

  /* ---- put stored links back into their slots (GitHub → GitHub slot …); unknown ones become websites */
  const slotVals = Object.fromEntries(SLOTS.map((s) => [s.id, '']));
  const sites = [];
  for (const l of profile.links || []) {
    const b = brandOf(l.url);
    const slot = SLOT_BY_ICON[b.icon];
    if (slot && !slotVals[slot.id]) slotVals[slot.id] = l.url;
    else sites.push(l.url);
  }

  /* ---- avatar */
  const avatarSlot = h('div.avatar-ring');
  const drawAvatar = () => {
    const a = avatar({ displayName: nameInput.value || profile.displayName, photoURL }, 84);
    if (photoURL) {
      a.classList.add('zoomable');
      a.onclick = () => openLightbox([{ src: photoURL, name: 'profile-photo', caption: 'Profile photo' }], 0, { origin: a.querySelector('img') });
    }
    avatarSlot.replaceChildren(a);
  };
  const fileInput = h('input', {
    type: 'file', accept: 'image/*', hidden: true,
    onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try { photoURL = await makeAvatar(f); drawAvatar(); } catch (err) { toast(err.message, 'error'); }
      e.target.value = '';
    },
  });

  /* ---- cover: empty = default EUB-CSE banner; picking a photo crops it to 3:1 (see lib/image.js) */
  const coverView = cover(coverURL, { name: profile.username || 'profile', parallax: false });
  const coverFile = h('input', {
    type: 'file', accept: 'image/*', hidden: true,
    onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try { coverURL = await makeCover(f); coverView.set(coverURL); drawCoverBtns(); toast('Cover ready — Save to apply', 'info'); } catch (err) { toast(err.message, 'error'); }
      e.target.value = '';
    },
  });
  const coverBtns = h('div.btns');
  const drawCoverBtns = () => fill(coverBtns,
    h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: () => coverFile.click() }, icon('imageup', 15), coverURL ? 'Change cover' : 'Add cover'),
    coverURL ? h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: () => openLightbox([{ src: coverURL, name: 'cover', caption: 'Cover photo' }]) }, icon('expand', 15), 'Preview') : null,
    coverURL ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => ((coverURL = ''), coverView.set(''), drawCoverBtns()) }, 'Remove') : null,
    coverFile);

  /* ---- fields */
  const nameInput = h('input.input', { value: profile.displayName || '', maxlength: 60, placeholder: 'Your name', oninput: () => drawAvatar() });
  const bioCount = h('span.hint', null, '');
  const bioInput = h('textarea.textarea', { maxlength: 500, placeholder: 'A few words about you…', oninput: () => (bioCount.textContent = `${bioInput.value.length}/500`) });
  bioInput.value = profile.bio || '';
  bioCount.textContent = `${bioInput.value.length}/500`;

  const unameInput = h('input.input', { value: profile.username || suggest(user), maxlength: 20, placeholder: 'username', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const unameHint = h('span.hint');
  const preview = h('div.link-preview');
  const drawPreview = () => {
    const n = normalizeUsername(unameInput.value) || 'username';
    preview.replaceChildren(location.host + '/@', h('b', null, n));
  };
  const setHint = (t, cls = '') => ((unameHint.textContent = t), (unameHint.className = 'hint ' + cls));
  const check = debounce(async () => {
    const n = normalizeUsername(unameInput.value);
    unameInput.value = n;
    drawPreview();
    if (!USERNAME_RE.test(n)) { usernameOK = false; return setHint('3–20 characters: a–z, 0–9, underscore.', 'bad'); }
    if (RESERVED.includes(n)) { usernameOK = false; return setHint('That username is reserved.', 'bad'); }
    if (n === profile.username) { usernameOK = true; return setHint('This is your current username.', 'ok'); }
    setHint('Checking…');
    try {
      usernameOK = await isUsernameAvailable(n, user.uid);
      setHint(usernameOK ? `@${n} is available` : `@${n} is already taken`, usernameOK ? 'ok' : 'bad');
    } catch { usernameOK = true; setHint(''); }
  }, 350);
  unameInput.addEventListener('input', () => { usernameOK = false; check(); });

  /* ---- privacy: Public / Private account (stored as users/{uid}.isPublic, enforced by firestore.rules) */
  const visBox = h('div.seg-3d.vis-seg', { role: 'radiogroup', 'aria-label': 'Account visibility' });
  const visNote = h('div.vis-note');
  const drawVis = () => {
    const opt = (val, ic, title, sub) =>
      h('button.seg-btn' + (isPublic === val ? '.active' : ''), {
        type: 'button', role: 'radio', 'aria-checked': String(isPublic === val),
        onclick: () => { isPublic = val; drawVis(); },
      }, icon(ic, 20), h('span', h('b', null, title), h('small', null, sub)));
    visBox.replaceChildren(
      opt(true, 'globe', 'Public', 'Anyone with the link'),
      opt(false, 'lock', 'Private', 'Only you')
    );
    visNote.className = 'vis-note ' + (isPublic ? 'is-public' : 'is-private');
    visNote.replaceChildren(
      icon(isPublic ? 'eye' : 'eyeoff', 16),
      isPublic
        ? 'Profile, public notes and public files are visible.'
        : 'Visitors see “not found” — profile, notes and files are hidden.'
    );
  };

  /* ---- appearance (instant, no save needed) */
  const themeBox = h('div.seg-3d.theme-seg', { role: 'radiogroup', 'aria-label': 'Theme' });
  const drawTheme = () => {
    const cur = getTheme();
    const opt = (v, ic, label) =>
      h('button.seg-btn.compact' + (cur === v ? '.active' : ''), { type: 'button', role: 'radio', 'aria-checked': String(cur === v), onclick: () => (setTheme(v), drawTheme()) }, icon(ic, 18), h('span', h('b', null, label)));
    themeBox.replaceChildren(opt('light', 'sun', 'Light'), opt('dark', 'moon', 'Dark'), opt('system', 'laptop', 'System'));
  };

  /* ---- social links */
  const slotGrid = h('div.social-grid');
  const slotInputs = {};
  for (const s of SLOTS) {
    const input = h('input.input', { type: 'text', value: slotVals[s.id], placeholder: s.ph, inputmode: 'url', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': s.label });
    slotInputs[s.id] = input;
    slotGrid.append(h('label.social-slot', h('span.social-badge.b-' + s.id, icon(s.icon, 20)), h('span.social-body', h('span.social-name', null, s.label), input)));
  }
  const sitesBox = h('div');
  const drawSites = () => {
    fill(sitesBox,
      ...sites.map((url, i) =>
        h('div.social-slot.site',
          h('span.social-badge.b-site', icon('globe', 20)),
          h('input.input', { type: 'text', value: url, placeholder: 'yourwebsite.com', inputmode: 'url', autocapitalize: 'off', 'aria-label': 'Website', oninput: (e) => (sites[i] = e.target.value) }),
          h('button.btn.btn-outline.btn-icon.btn-sm', { type: 'button', 'aria-label': 'Remove website', onclick: () => (sites.splice(i, 1), drawSites()) }, icon('x', 16)))),
      sites.length < MAX_SITES ? h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: () => (sites.push(''), drawSites(), sitesBox.querySelector('.site:last-of-type input')?.focus()) }, icon('plus', 15), 'Add website') : null
    );
  };

  /* ---- save: validates links, claims a new username if changed, then writes the profile */
  const saveBtn = h('button.btn.btn-primary.btn-lg', { onclick: save }, icon('save', 16), 'Save');
  async function save() {
    const displayName = nameInput.value.trim();
    if (!displayName) return toast('Please enter your name.', 'error');
    const uname = normalizeUsername(unameInput.value);
    if (!USERNAME_RE.test(uname) || RESERVED.includes(uname)) return toast('Choose a valid username.', 'error');

    const cleanLinks = [];
    const seen = new Set();
    const add = (raw, base, name) => {
      if (!raw.trim()) return true;
      const url = normalizeLink(raw, base);
      if (!url) { toast(`${name}: “${raw}” is not a valid link.`, 'error'); return false; }
      if (!seen.has(url)) { seen.add(url); cleanLinks.push({ label: brandOf(url).label, url }); }
      return true;
    };
    for (const s of SLOTS) if (!add(slotInputs[s.id].value, s.base, s.label)) return;
    for (const raw of sites) if (!add(raw, null, 'Website')) return;

    saveBtn.disabled = true;
    try {
      if (uname !== profile.username) {
        if (profile.username && !confirm(`Change your link to /@${uname}?\n\nYour old link /@${profile.username} will stop working.`)) { saveBtn.disabled = false; return; }
        await claimUsername(user.uid, uname, profile.username);
      }
      await saveProfile(user.uid, { displayName, bio: bioInput.value.trim(), photoURL, coverURL, links: cleanLinks, isPublic });
      await refreshProfile();
      toast('Profile saved', 'success');
      setLeaveGuard(null);
      if (welcome) navigate('/dashboard');
      else navigate('/profile', { replace: true });
    } catch (e) {
      console.error(e);
      toast(e.message || 'Could not save profile', 'error', 6000);
    } finally {
      saveBtn.disabled = false;
    }
  }

  drawAvatar(); drawCoverBtns(); drawSites(); drawPreview(); drawVis(); drawTheme();
  if (!profile.username) check();

  main.append(
    welcome ? h('div.banner', icon('zap', 18), 'Pick a username to get started') : null,
    h('div.page-head', h('h1.page-title', icon('user', 24), 'Profile')),

    h('section.card.form-card', h('h2', icon('link', 17), 'Link'),
      h('label.field', h('span.field-label', null, 'Username'), h('div.username-input', h('span', null, '@'), unameInput), unameHint, preview),
      profile.username ? h('div.btn-row',
        h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: () => copyText(shareUrl(profile.username), 'Share link copied') }, icon('copy', 15), 'Copy link'),
        h('a.btn.btn-outline.btn-sm', { href: '/@' + profile.username }, icon('external', 15), 'View public page')) : null
    ),

    h('section.card.form-card', h('h2', icon('shield', 17), 'Verification'),
      profile.verified
        ? h('p', null, 'Verified student ', verifiedBadge(profile, { size: 20 }), ' · ', profile.verified.batch || '')
        : h('p.muted', null, 'Get the blue tick next to your name by verifying your EUB-CSE student ID.'),
      h('a.btn.btn-outline.btn-sm', { href: '/verifying' }, icon('shield', 15), profile.verified ? 'View details' : 'Get verified')),

    h('section.card.form-card', h('h2', icon('shield', 17), 'Privacy'),
      visBox, visNote),

    h('section.card.form-card', h('h2', icon('user', 17), 'Profile'),
      h('div.field', h('span.field-label', null, 'Cover photo'),
        h('div.cover-edit', coverView.el), coverBtns,
      ),
      h('div.field', h('span.field-label', null, 'Profile photo'),
        h('div.avatar-row', avatarSlot, h('div.btns',
          h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: () => fileInput.click() }, icon('camera', 15), 'Change photo'),
          h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => ((photoURL = ''), drawAvatar()) }, 'Remove'),
          fileInput)),
      ),
      h('label.field', h('span.field-label', null, 'Name'), nameInput),
      h('label.field', h('span.field-label', null, 'Bio'), bioInput, bioCount)
    ),

    h('section.card.form-card', h('h2', icon('share', 17), 'Social'),
      slotGrid,
      h('div.field', { style: 'margin-top:10px' }, h('span.field-label', null, 'Websites'), sitesBox)
    ),

    h('section.card.form-card', h('h2', icon('palette', 17), 'Theme'), themeBox),

    h('div.save-bar', saveBtn)
  );
  return () => coverView.stop();
}
