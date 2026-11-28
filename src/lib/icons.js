/**
 * Icon registry.
 * Every icon in the app is requested by a short NAME:   icon('copy', 16)
 *
 * To add a new icon:
 *   1. find it on https://lucide.dev  (e.g. "Bell")
 *   2. add `Bell` to the import list below
 *   3. add a line to `map`:   bell: Bell,
 *   4. use it anywhere:       icon('bell')
 */
/**
 * HOW TO EXTEND — Brand logos that lucide lacks live in `custom` (raw SVG path).
 */
import {
  createElement, Bold, Italic, Underline, Strikethrough, Undo2, Redo2, List, ListOrdered, ListChecks, Quote, Minus,
  Image, Link, AlignLeft, AlignCenter, AlignRight, AlignJustify, Highlighter, Baseline, RemoveFormatting, Copy,
  Download, Share2, Pencil, Trash2, Plus, LogOut, User, Sun, Moon, Check, X, Globe, Lock, Eye, EyeOff, FileText, FileDown,
  Search, ArrowLeft, ExternalLink, Camera, NotebookPen, Save, ClipboardCheck, Printer, ChevronDown, ChevronLeft, ChevronRight,
  Upload, Unlink, ImagePlus, Zap, Smartphone, Monitor, Link2, Github, Linkedin, Facebook, Twitter, Youtube, Instagram,
  Subscript, Superscript, Code, Eraser, Indent, Outdent, Maximize2, ShieldCheck, Mail, Send, MessageCircle, Twitch,
  RotateCw, Scan, ImageUp, Dribbble, Figma, Codepen, Gitlab, Laptop, ZoomIn, ZoomOut, Palette, Type, Sparkles, Heading1, Pilcrow,
  // --- file section ---
  FolderOpen, File as FileIcon, FileImage, FileVideo, FileAudio, FileArchive, FileCode, FileSpreadsheet, Presentation,
  CloudUpload, HardDrive, Loader, TriangleAlert, Inbox,
  // --- tables / time ---
  PanelLeft, SeparatorHorizontal, Table, TableProperties, Columns3, Rows3, BetweenVerticalStart, BetweenVerticalEnd, BetweenHorizontalStart,
  BetweenHorizontalEnd, TableCellsMerge, TableCellsSplit, PaintBucket, Clock, LayoutDashboard,
} from 'lucide';

const map = {
  // text formatting
  bold: Bold, italic: Italic, underline: Underline, strike: Strikethrough, sub: Subscript, sup: Superscript, code: Code,
  undo: Undo2, redo: Redo2, clear: RemoveFormatting, eraser: Eraser, type: Type, h1: Heading1, pilcrow: Pilcrow,
  list: List, olist: ListOrdered, tasks: ListChecks, quote: Quote, minus: Minus, indent: Indent, outdent: Outdent,
  left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify, highlight: Highlighter, color: Baseline,
  // actions
  copy: Copy, copied: ClipboardCheck, download: Download, upload: Upload, share: Share2, edit: Pencil, trash: Trash2,
  plus: Plus, check: Check, x: X, save: Save, print: Printer, search: Search, external: ExternalLink, zap: Zap,
  back: ArrowLeft, down: ChevronDown, prev: ChevronLeft, next: ChevronRight, expand: Maximize2,
  // account & visibility
  logout: LogOut, user: User, globe: Globe, lock: Lock, eye: Eye, eyeoff: EyeOff, shield: ShieldCheck, mail: Mail,
  // theme / device
  sun: Sun, moon: Moon, laptop: Laptop, monitor: Monitor, phone: Smartphone,
  // content
  image: Image, imageplus: ImagePlus, imageup: ImageUp, camera: Camera, link: Link, link2: Link2, unlink: Unlink,
  file: FileText, filedown: FileDown, notes: NotebookPen, palette: Palette, sparkles: Sparkles,
  // viewer
  zoomin: ZoomIn, zoomout: ZoomOut, rotate: RotateCw, actual: Scan,
  // social brands
  github: Github, linkedin: Linkedin, facebook: Facebook, twitter: Twitter, youtube: Youtube, instagram: Instagram,
  telegram: Send, whatsapp: MessageCircle, twitch: Twitch, dribbble: Dribbble, figma: Figma, codepen: Codepen, gitlab: Gitlab,
  // files section
  folder: FolderOpen, anyfile: FileIcon, fileimage: FileImage, filevideo: FileVideo, fileaudio: FileAudio,
  filearchive: FileArchive, filecode: FileCode, filesheet: FileSpreadsheet, fileslides: Presentation,
  cloudup: CloudUpload, storage: HardDrive, loader: Loader, alert: TriangleAlert, inbox: Inbox,
  panel: PanelLeft, pagebreak: SeparatorHorizontal,
  // tables
  table: Table, tableprops: TableProperties, col: Columns3, row: Rows3, colbefore: BetweenHorizontalStart, colafter: BetweenHorizontalEnd,
  rowbefore: BetweenVerticalStart, rowafter: BetweenVerticalEnd, merge: TableCellsMerge, split: TableCellsSplit, fill: PaintBucket,
  clock: Clock, dashboard: LayoutDashboard,
};

/**
 * Icons that lucide does not have (brand logos) are drawn from raw SVG paths.
 * To add one: put `{ path: '<svg path d=…>' }` here (24×24 viewBox, filled with the text colour).
 */
const custom = {
  // official WhatsApp glyph
  whatsapp: { path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z' },
};

/** Returns an <svg> element for a named icon (falls back to ⚡ if the name is unknown). */
export function icon(name, size = 18) {
  if (custom[name]) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', custom[name].path);
    svg.append(p);
    return svg;
  }
  const node = map[name] || Zap;
  return createElement(node, { width: size, height: size, 'stroke-width': 2, class: 'icon', 'aria-hidden': 'true' });
}
