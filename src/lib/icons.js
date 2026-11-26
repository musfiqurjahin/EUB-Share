import {
  createElement, Bold, Italic, Underline, Strikethrough, Undo2, Redo2, List, ListOrdered, ListChecks, Quote, Minus,
  Image, Link, AlignLeft, AlignCenter, AlignRight, AlignJustify, Highlighter, Baseline, RemoveFormatting, Copy,
  Download, Share2, Pencil, Trash2, Plus, LogOut, User, Sun, Moon, Check, X, Globe, Lock, Eye, EyeOff, FileText, FileDown,
  Search, ArrowLeft, ExternalLink, Camera, NotebookPen, Save, ClipboardCheck, Printer, ChevronDown, ChevronLeft, ChevronRight,
  Upload, Unlink, ImagePlus, Zap, Smartphone, Monitor, Link2, Github, Linkedin, Facebook, Twitter, Youtube, Instagram,
  Subscript, Superscript, Code, Eraser, Indent, Outdent, Maximize2, ShieldCheck, Mail, Send, MessageCircle, Twitch,
  RotateCw, Scan, ImageUp, Dribbble, Figma, Codepen, Gitlab, Laptop, ZoomIn, ZoomOut, Palette, Type, Sparkles, Heading1, Pilcrow,
} from 'lucide';

const map = {
  bold: Bold, italic: Italic, underline: Underline, strike: Strikethrough, undo: Undo2, redo: Redo2, list: List,
  olist: ListOrdered, tasks: ListChecks, quote: Quote, minus: Minus, image: Image, link: Link, left: AlignLeft,
  center: AlignCenter, right: AlignRight, justify: AlignJustify, highlight: Highlighter, color: Baseline,
  clear: RemoveFormatting, copy: Copy, download: Download, share: Share2, edit: Pencil, trash: Trash2, plus: Plus,
  logout: LogOut, user: User, sun: Sun, moon: Moon, check: Check, x: X, globe: Globe, lock: Lock, eye: Eye, eyeoff: EyeOff,
  file: FileText, filedown: FileDown, search: Search, back: ArrowLeft, external: ExternalLink, camera: Camera,
  notes: NotebookPen, save: Save, copied: ClipboardCheck, print: Printer, down: ChevronDown, prev: ChevronLeft, next: ChevronRight,
  upload: Upload, unlink: Unlink, imageplus: ImagePlus, zap: Zap, phone: Smartphone, monitor: Monitor, link2: Link2,
  github: Github, linkedin: Linkedin, facebook: Facebook, twitter: Twitter, youtube: Youtube, instagram: Instagram,
  sub: Subscript, sup: Superscript, code: Code, eraser: Eraser, indent: Indent, outdent: Outdent, expand: Maximize2,
  shield: ShieldCheck, mail: Mail, telegram: Send, whatsapp: MessageCircle, twitch: Twitch, dribbble: Dribbble,
  figma: Figma, codepen: Codepen, gitlab: Gitlab, laptop: Laptop, zoomin: ZoomIn, zoomout: ZoomOut, palette: Palette,
  imageup: ImageUp, rotate: RotateCw, actual: Scan, type: Type, sparkles: Sparkles, h1: Heading1, pilcrow: Pilcrow,
};

/** Returns an <svg> element for a named icon. */
export function icon(name, size = 18) {
  const node = map[name] || Zap;
  return createElement(node, { width: size, height: size, 'stroke-width': 2, class: 'icon', 'aria-hidden': 'true' });
}
