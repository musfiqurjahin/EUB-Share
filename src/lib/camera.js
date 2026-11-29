/**
 * ============================================================================
 *  camera.js — take a photo with the device camera (used for ID-card photos)
 * ============================================================================
 *  pickPhoto({ title, hint }) → Promise<File | null>
 *    • phones/tablets: opens the native camera app (input capture="environment")
 *    • computers: opens a live-camera dialog (getUserMedia) with Capture / Retake
 *    • "Upload instead" is always available as a fallback.
 *  Returns null when the user cancels.
 */
/**
 * HOW TO EXTEND — Change resolution in `constraints()`. The photo is compressed later by lib/verification.js.
 */
import { h, toast } from './ui.js';
import { icon } from './icons.js';

const isTouch = () => matchMedia('(pointer: coarse)').matches;
const canStream = () => !!navigator.mediaDevices?.getUserMedia;

function chooseFile(capture) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept: 'image/*', hidden: true });
    if (capture) input.setAttribute('capture', 'environment');
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
    input.addEventListener('cancel', () => { resolve(null); input.remove(); });
    document.body.append(input);
    input.click();
  });
}

export const uploadPhoto = () => chooseFile(false);

export async function pickPhoto({ title = 'Take a photo', hint = '' } = {}) {
  if (isTouch() || !canStream()) return chooseFile(true);
  return new Promise((resolve) => {
    let stream = null;
    let facing = 'environment';
    let shot = null; // File after capture

    const video = h('video.cam-video', { autoplay: true, playsinline: true, muted: true });
    const preview = h('img.cam-video', { hidden: true, alt: 'Captured photo' });
    const msg = h('p.muted.cam-msg', null, hint);
    const done = (v) => { stop(); document.removeEventListener('keydown', onKey); overlay.remove(); resolve(v); };
    const onKey = (e) => e.key === 'Escape' && done(null);
    const stop = () => stream?.getTracks().forEach((t) => t.stop());

    const start = async () => {
      stop();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        video.srcObject = stream;
        msg.textContent = hint;
      } catch (e) {
        msg.textContent = 'Camera not available (' + (e.name === 'NotAllowedError' ? 'permission denied' : e.message) + '). Use “Upload instead”.';
      }
    };

    const snap = () => {
      if (!video.videoWidth) return toast('Camera is not ready yet.', 'error');
      const c = document.createElement('canvas');
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      c.toBlob((b) => {
        shot = new File([b], 'id-photo.jpg', { type: 'image/jpeg' });
        preview.src = URL.createObjectURL(b);
        video.hidden = true; preview.hidden = false;
        drawBtns();
      }, 'image/jpeg', 0.92);
    };
    const retake = () => { shot = null; preview.hidden = true; video.hidden = false; drawBtns(); };

    const btns = h('div.modal-actions');
    const drawBtns = () => btns.replaceChildren(
      ...(shot
        ? [h('button.btn.btn-ghost', { type: 'button', onclick: retake }, 'Retake'), h('button.btn.btn-primary', { type: 'button', onclick: () => done(shot) }, icon('check', 16), 'Use this photo')]
        : [
            h('button.btn.btn-ghost', { type: 'button', onclick: async () => { const f = await chooseFile(false); if (f) done(f); } }, icon('upload', 16), 'Upload instead'),
            h('button.btn.btn-outline', { type: 'button', title: 'Switch camera', onclick: () => { facing = facing === 'environment' ? 'user' : 'environment'; start(); } }, icon('rotate', 16)),
            h('button.btn.btn-primary', { type: 'button', onclick: snap }, icon('camera', 16), 'Capture'),
          ]));
    drawBtns();

    const overlay = h('div.modal-overlay', { onclick: (e) => e.target === overlay && done(null) },
      h('div.modal.cam-modal', { role: 'dialog', 'aria-modal': 'true' },
        h('h3', null, title), h('div.cam-frame', video, preview), msg, btns));
    document.body.append(overlay);
    document.addEventListener('keydown', onKey);
    start();
  });
}
