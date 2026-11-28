/**
 * ============================================================================
 *  clipboard.js — copy & download helpers.
 *    copyText / copyRich (keeps formatting for Word/Docs) / copyImage
 *    downloadImage / downloadBlob  (save any Blob as a file)
 *  Falls back gracefully on browsers that block the modern clipboard API.
 * ============================================================================
 */
/**
 * HOW TO EXTEND — copyRich() writes BOTH text/html and text/plain so pasting into Word keeps formatting while code editors get plain text.
 */
import { toPngBlob } from './image.js';
import { toast } from './ui.js';

/** Copy plain text (works on https + localhost, with a legacy fallback). */
export async function copyText(text, okMessage = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) return toast('Copy failed — select the text and press Ctrl+C', 'error'), false;
  }
  if (okMessage) toast(okMessage, 'success');
  return true;
}

/** Copy formatted content: pastes with formatting into Docs/Word, as plain text elsewhere. */
export async function copyRich(html, text, okMessage = 'Copied') {
  try {
    if (!window.ClipboardItem) throw new Error('no ClipboardItem');
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      }),
    ]);
    if (okMessage) toast(okMessage, 'success');
    return true;
  } catch {
    return copyText(text, okMessage);
  }
}

/** Copy an image so it can be pasted straight into Word, Docs, chat apps, Paint… */
export async function copyImage(src, okMessage = 'Image copied — paste it anywhere') {
  try {
    if (!window.ClipboardItem) throw new Error('unsupported');
    // Passing a promise keeps Safari happy (it must start inside the click).
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPngBlob(src) })]);
    toast(okMessage, 'success');
    return true;
  } catch (e) {
    toast('Your browser blocked image copy — right-click the image and choose “Copy image”.', 'error', 4200);
    return false;
  }
}

export async function downloadImage(src, name = 'image') {
  const blob = await toPngBlob(src);
  downloadBlob(blob, `${name}.png`);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
