/**
 * GitHub Pages has no SPA rewrites: unknown paths serve 404.html.
 * Copying the built index.html there makes deep links (/pro/<slug>,
 * /legal/terms, /reset-password...) boot the app, which then routes
 * client-side. The HTTP status stays 404 on first load - a known
 * GitHub Pages limitation, acceptable for app routes.
 */
import { copyFile } from 'node:fs/promises';
await copyFile('dist/index.html', 'dist/404.html');
console.log('postbuild: dist/404.html written (SPA deep-link fallback)');
