/* Applies the saved theme before the page paints (no flash). Kept as a separate file so the Content-Security-Policy can forbid inline scripts. */
try {
  var t = localStorage.getItem('eub-theme') || 'system';
  var d = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
} catch (e) {}
