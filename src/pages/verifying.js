/**
 * ============================================================================
 *  /verifying — get the blue "verified student" badge
 * ============================================================================
 *  1. The student enters: full name, CSE batch number (e.g. CSE-31)
 *  2. captures / uploads the FRONT and BACK of the student ID card
 *  3. submits → the request appears in the Admin app (Electron) → admin approves
 *  4. a blue tick appears after the name on every page.
 *
 *  Status is live (Firestore listener): pending → approved / rejected.
 *  ID photos are private: only the owner and admins can ever read them.
 */
/**
 * HOW TO EXTEND — Texts: STATUS copy in draw(). Extra form field: add an input below, send it in lib/verification.js, allow it in firestore.rules.
 */
import { h, toast, setTitle, fill, timeAgo, spinner } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { shell } from '../components/navbar.js';
import { verifiedBadge, badgeSvg } from '../components/verifiedBadge.js';
import { state } from '../lib/state.js';
import { refreshProfile } from '../lib/auth.js';
import { VERIFY, BRAND } from '../config.js';
import { pickPhoto, uploadPhoto } from '../lib/camera.js';
import { listenVerification, getMyIdImages, prepareIdPhoto, submitVerification, batchLabel } from '../lib/verification.js';

export default function verifying(app) {
  setTitle('Get verified');
  const main = shell(app, { narrow: true });
  const { user } = state;

  /* ---- signed out: ask to sign in first ----------------------------------- */
  if (!user) {
    fill(main,
      h('div.page-head', h('h1.page-title', icon('shield', 24), 'Get verified')),
      h('section.card.form-card.vf-center',
        h('span.vf-seal', { html: badgeSvg(64) }),
        h('h2', null, 'Sign in to request your blue badge'),
        h('p.muted', null, `Verified ${BRAND.appName} students get a blue tick next to their name.`),
        h('a.btn.btn-primary', { href: '/' }, 'Sign in / Create account')));
    return;
  }

  const view = h('div.vf-view', spinner());
  fill(main, h('div.page-head', h('h1.page-title', icon('shield', 24), 'Get verified')), view);

  let rec = undefined; // verification record (null = none yet)
  let lastStatus;
  let editing = false;
  let busy = false;

  /* ---- form state --------------------------------------------------------- */
  const f = { name: state.profile?.displayName || '', batchNo: '', front: '', back: '', consent: false };

  const draw = () => {
    if (rec === undefined) return;
    const p = state.profile;
    const verified = p?.verified;
    const status = verified ? 'approved' : rec?.status || 'none';
    const showForm = !verified && (status === 'none' || status === 'rejected' || status === 'revoked' || (status === 'pending' && editing));

    fill(view, hero(), statusCard(status, verified, rec), showForm ? formCard(status) : null, privacyCard());
  };

  /* ---- pieces ------------------------------------------------------------- */
  const hero = () => h('section.vf-hero.card',
    h('span.vf-seal', { html: badgeSvg(54) }),
    h('div', h('h2', null, 'Verified student badge'),
      h('p.muted', null, `A blue tick after your name tells everyone you are a real ${BRAND.appName} student. Send your name, batch and student-ID photos once — an admin checks them.`)));

  const statusCard = (status, verified, r) => {
    if (status === 'approved') {
      return h('section.card.form-card.vf-status.is-approved',
        h('h2', icon('check', 17), 'You are verified'),
        h('p', null, state.profile?.displayName || '', ' ', verifiedBadge(state.profile, { size: 20 })),
        h('p.muted', null, `Batch ${verified.batch || '—'} · tap the tick to see how others see it. To change your batch, contact an admin.`));
    }
    if (status === 'pending') {
      const thumbs = h('div.vf-thumbs');
      getMyIdImages(user.uid).then((d) => d && thumbs.isConnected && thumbs.replaceChildren(h('img', { src: d.front, alt: 'ID front' }), h('img', { src: d.back, alt: 'ID back' })));
      return h('section.card.form-card.vf-status.is-pending',
        h('h2', icon('clock', 17), 'Under review'),
        h('p', null, `Submitted ${timeAgo(r.submittedAt) || 'just now'} · ${r.name} · ${r.batch}`),
        h('p.muted', null, 'An admin will check your details. This page updates by itself — you can close it.'),
        thumbs,
        editing ? null : h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: () => { editing = true; f.name = r.name; f.batchNo = (r.batch || '').replace(VERIFY.prefix, ''); draw(); } }, icon('edit', 15), 'Edit & resubmit'));
    }
    if (status === 'rejected' || status === 'revoked') {
      return h('section.card.form-card.vf-status.is-rejected',
        h('h2', icon('alert', 17), status === 'revoked' ? 'Your badge was removed' : 'Request not approved'),
        r?.adminNote ? h('p', null, h('b', null, 'Reason: '), r.adminNote) : null,
        h('p.muted', null, 'You can fix the details and submit again below.'));
    }
    return null;
  };

  const photoSlot = (side, label) => {
    const box = h('div.id-slot');
    const draw1 = () => {
      const src = f[side];
      const set = async (file) => {
        if (!file) return;
        box.classList.add('busy');
        try { f[side] = await prepareIdPhoto(file); } catch (e) { toast(e.message, 'error'); }
        box.classList.remove('busy');
        draw1(); refreshSubmit();
      };
      fill(box,
        src ? h('img', { src, alt: label }) : h('div.id-empty', icon('camera', 30), h('b', null, label), h('small', null, 'Whole card, sharp and readable')),
        h('div.id-btns',
          h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => set(await pickPhoto({ title: label, hint: 'Hold the card flat, fill the frame, avoid glare.' })) }, icon('camera', 15), src ? 'Retake' : 'Take photo'),
          h('button.btn.btn-outline.btn-sm', { type: 'button', onclick: async () => set(await uploadPhoto()) }, icon('upload', 15), 'Upload')));
    };
    draw1();
    return box;
  };

  let submitBtn;
  const refreshSubmit = () => { if (submitBtn) submitBtn.disabled = busy || !valid(); };
  const valid = () => f.name.trim().length >= 2 && VERIFY.batchPattern.test(String(f.batchNo)) && f.front && f.back && f.consent;

  const formCard = (status) => {
    const nameIn = h('input.input', { value: f.name, maxlength: 80, placeholder: 'Your full name (as on the ID card)', autocomplete: 'name', oninput: (e) => { f.name = e.target.value; refreshSubmit(); } });
    const batchIn = h('input.input', { value: f.batchNo, inputmode: 'numeric', maxlength: 3, placeholder: '31', 'aria-label': 'Batch number', oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3); f.batchNo = e.target.value; batchPreview.textContent = f.batchNo ? batchLabel(f.batchNo) : ''; refreshSubmit(); } });
    const batchPreview = h('span.hint', null, f.batchNo ? batchLabel(f.batchNo) : '');
    const consent = h('input', { type: 'checkbox', checked: f.consent, onchange: (e) => { f.consent = e.target.checked; refreshSubmit(); } });
    submitBtn = h('button.btn.btn-primary.btn-lg', { type: 'button', disabled: true, onclick: submit }, icon('shield', 16), status === 'pending' ? 'Resubmit for verification' : 'Submit for verification');
    queueMicrotask(refreshSubmit);

    return h('section.card.form-card',
      h('h2', icon('user', 17), 'Your details'),
      h('label.field', h('span.field-label', null, 'Full name'), nameIn),
      h('label.field', h('span.field-label', null, 'CSE batch'), h('div.batch-input', h('span', null, VERIFY.prefix), batchIn), batchPreview, h('span.hint', null, ' e.g. type 31 for CSE-31')),
      h('h2', { style: 'margin-top:16px' }, icon('camera', 17), 'Student ID card'),
      h('div.id-grid', photoSlot('front', 'Front side'), photoSlot('back', 'Back side')),
      h('label.vf-consent', consent, h('span', null, 'These are my own details and my own ID card. I allow the admins to review them for verification.')),
      h('div.save-bar', editing ? h('button.btn.btn-ghost', { type: 'button', onclick: () => { editing = false; draw(); } }, 'Cancel') : null, submitBtn));
  };

  const privacyCard = () => h('p.vf-privacy.muted', icon('lock', 14), ' Your ID photos are private — only you and the site admins can see them, and they are never shown on your profile. Only the blue tick, your batch and the verified date are public.');

  async function submit() {
    if (!valid() || busy) return;
    busy = true; refreshSubmit();
    try {
      await submitVerification({ user, profile: state.profile, existing: rec, name: f.name, batchNo: f.batchNo, front: f.front, back: f.back });
      toast('Submitted — waiting for admin review', 'success', 4000);
      editing = false; f.front = ''; f.back = ''; f.consent = false;
    } catch (e) {
      console.error(e);
      toast(e.message || 'Could not submit', 'error', 6000);
    } finally {
      busy = false; draw();
    }
  }

  /* ---- live status -------------------------------------------------------- */
  refreshProfile().then(draw).catch(() => {});
  const off = listenVerification(user.uid, (r) => {
    rec = r;
    const s = r?.status;
    if (lastStatus !== undefined && s !== lastStatus) refreshProfile().then(draw).catch(() => {}); // badge appears / disappears
    lastStatus = s;
    if (r?.name && !f.name) f.name = r.name;
    draw();
  }, (e) => { rec = null; console.error(e); toast(e.message, 'error', 5000); draw(); });
  return off;
}
