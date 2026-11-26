import { defineConfig } from 'vite';

/**
 * Vite treats URLs that start with "/@" (like /@vite/client, /@fs/...) as internal.
 * Our public links look like /@username, so in dev we send those to the SPA shell.
 * (Production is handled by the Firebase Hosting rewrite in firebase.json.)
 */
const INTERNAL = /^\/@(vite|fs|id|react-refresh|modules)(\/|$)/;
const spaAtRoutes = () => ({
  name: 'spa-at-username-routes',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const path = (req.url || '').split('?')[0];
      if (/^\/@[^/]+/.test(path) && !INTERNAL.test(path) && !/\.[a-z0-9]+$/i.test(path)) {
        req.url = '/index.html';
      }
      next();
    });
  },
});

export default defineConfig({
  plugins: [spaAtRoutes()],
  optimizeDeps: {
    // pre-bundle the lazy-loaded editor/export code so the first `npm run dev` page load never reloads
    include: ['@tiptap/core', '@tiptap/starter-kit', '@tiptap/extension-underline', '@tiptap/extension-text-align', '@tiptap/extension-text-style', '@tiptap/extension-color', '@tiptap/extension-highlight', '@tiptap/extension-link', '@tiptap/extension-image', '@tiptap/extension-placeholder', '@tiptap/extension-task-list', '@tiptap/extension-task-item', 'docx', 'dompurify'],
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase';
          if (id.includes('node_modules/docx') || id.includes('node_modules/jszip')) return 'docx';
        },
      },
    },
  },
});
