/**
 * ============================================================================
 *  image.js — everything about pictures.
 *    compressImage(file)   shrink a photo for a note (limits: IMAGES in config.js)
 *    makeAvatar(file)      square 256 px profile photo
 *    makeCover(file)       3:1 wide cover (1200×400) — centre-cropped
 *    toPngBlob(src)        convert any image src to PNG (used for copy / save)
 *  Everything is processed in the browser (canvas); nothing is uploaded elsewhere.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — All functions return data-URL strings so they can be stored directly in Firestore documents.
 */
import { IMAGES } from '../config.js';
/**
 * Image helpers. Everything is stored as base64 data-URLs inside Firestore,
 * so images are compressed in the browser first to keep notes small.
 */

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image.'));
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.src = src;
  });

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read that file.'));
    r.readAsDataURL(file);
  });

const dataUrlBytes = (url) => Math.round(((url.length - url.indexOf(',') - 1) * 3) / 4);

function drawToCanvas(img, maxDim, { square = 0, background = '#ffffff' } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (square) {
    // center-crop to a square (profile picture)
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    canvas.width = canvas.height = square;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, square, square);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, square, square);
    return canvas;
  }
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Compress an image File to a data-URL that is (usually) under `targetBytes`.
 * Small PNG/GIF/WebP files are kept as they are (keeps transparency + animation).
 */
export async function compressImage(file, { targetBytes = IMAGES.noteTargetBytes, maxDim = IMAGES.noteMaxDim } = {}) {
  if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" is not an image.`);
  const original = await fileToDataUrl(file);
  if (/^image\/(png|gif|webp)$/.test(file.type) && file.size <= 120 * 1024) return original;

  const img = await loadImage(original);
  let dim = maxDim;
  let quality = 0.8;
  let out = drawToCanvas(img, dim).toDataURL('image/jpeg', quality);
  while (dataUrlBytes(out) > targetBytes && dim > 420) {
    dim = Math.round(dim * 0.82);
    quality = Math.max(0.6, quality - 0.05);
    out = drawToCanvas(img, dim).toDataURL('image/jpeg', quality);
  }
  return out;
}

/** Square avatar, ~256px JPEG (≈15–25 KB). */
export async function makeAvatar(file) {
  const img = await loadImage(await fileToDataUrl(file));
  return drawToCanvas(img, 256, { square: 256 }).toDataURL('image/jpeg', 0.85);
}

/** Wide cover photo: centre-cropped to 3:1, 1200×400 JPEG (≈60–150 KB). */
export async function makeCover(file) {
  const img = await loadImage(await fileToDataUrl(file));
  const W = 1200, H = 400;
  const ratio = W / H;
  let sw = img.naturalWidth, sh = img.naturalHeight;
  if (sw / sh > ratio) sw = sh * ratio; else sh = sw / ratio;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, H);
  let q = 0.82, out = canvas.toDataURL('image/jpeg', q);
  while (dataUrlBytes(out) > 200 * 1024 && q > 0.5) { q -= 0.08; out = canvas.toDataURL('image/jpeg', q); }
  return out;
}

/** Any image src (data-URL or URL) → PNG Blob (what the OS clipboard understands). */
export async function toPngBlob(src) {
  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not convert image.'))), 'image/png')
  );
}

export async function dataUrlToBytes(src) {
  if (src.startsWith('data:')) {
    const bin = atob(src.slice(src.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(await (await fetch(src)).arrayBuffer());
}

export async function imageSize(src) {
  const img = await loadImage(src);
  return { width: img.naturalWidth, height: img.naturalHeight };
}

export { dataUrlBytes };
