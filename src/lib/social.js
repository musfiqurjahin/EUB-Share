/**
 * ============================================================================
 *  social.js — recognises a URL's platform (GitHub, LinkedIn …) → label, icon, colour.
 *  Add a platform: one line in BRANDS (+ its icon in icons.js and a .b-xxx colour in style.css).
 * ============================================================================
 */
/**
 * HOW TO EXTEND — Used by the profile editor and the public page to pick the icon + colour for a link.
 */
/** Maps a URL to a brand (label + icon + accent colour). Each brand gets its own dedicated icon button. */
const BRANDS = [
  [/(^|\.)github\.com$/, 'GitHub', 'github', '#24292f'],
  [/(^|\.)gitlab\.com$/, 'GitLab', 'gitlab', '#e24329'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn', 'linkedin', '#0a66c2'],
  [/(^|\.)(facebook|fb)\.com$|^fb\.me$/, 'Facebook', 'facebook', '#1877f2'],
  [/(^|\.)(twitter|x)\.com$/, 'X', 'twitter', '#111111'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube', 'youtube', '#ff0000'],
  [/(^|\.)instagram\.com$/, 'Instagram', 'instagram', '#d6249f'],
  [/(^|\.)(t\.me|telegram\.me|telegram\.org)$/, 'Telegram', 'telegram', '#229ed9'],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, 'WhatsApp', 'whatsapp', '#25d366'],
  [/(^|\.)twitch\.tv$/, 'Twitch', 'twitch', '#9146ff'],
  [/(^|\.)dribbble\.com$/, 'Dribbble', 'dribbble', '#ea4c89'],
  [/(^|\.)figma\.com$/, 'Figma', 'figma', '#a259ff'],
  [/(^|\.)codepen\.io$/, 'CodePen', 'codepen', '#111111'],
];

export function brandOf(url) {
  let host = '';
  try {
    const u = new URL(url);
    if (u.protocol === 'mailto:') return { label: 'Email', icon: 'mail', color: '#e4572e', host: u.pathname };
    host = u.hostname.replace(/^www\./, '');
  } catch {
    return { label: url, icon: 'globe', color: '#6b665c', host: url };
  }
  const b = BRANDS.find(([re]) => re.test(host));
  return b ? { label: b[1], icon: b[2], color: b[3], host } : { label: host, icon: 'globe', color: '#6b665c', host };
}
