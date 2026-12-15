import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Vite build of the client; the server serves `dist/` from the same origin as the API (D-14).
// The PWA plugin writes the web app manifest and builds `src/sw.ts` with the precache list (D-04).
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // `src/serviceWorker.ts` registers through workbox-window; an injected inline script would
      // break the Content Security Policy.
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Larder',
        short_name: 'Larder',
        description: 'Household inventory and meal planner.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#0b5cad',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      // The plugin adds the manifest itself; the glob covers the shell and every icon once.
      includeManifestIcons: false,
      injectManifest: {
        globPatterns: ['**/*.{html,js,css,svg,png}'],
      },
    }),
  ],
});
