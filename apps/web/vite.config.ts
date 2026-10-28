import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Installable, offline-first PWA. The engine + vendored lamejs are part of the JS bundle,
    // so precaching the build assets caches them too (works fully offline).
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png', 'og.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: 'Swara — Architonix Labs LLP',
        short_name: 'Swara',
        description: 'Turn a name or sentence into melodious music and exportable ringtones.',
        theme_color: '#0D3A66',
        background_color: '#0A0A0A',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        categories: ['music', 'entertainment', 'utilities'],
        // Share text from any app straight into Swara (Android/ChromeOS installed PWA).
        share_target: {
          action: '/share',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        shortcuts: [
          { name: 'Surprise me', short_name: 'Surprise', url: '/?surprise=1' },
          { name: 'Birthday song', short_name: 'Birthday', url: '/?gift=birthday' },
          { name: 'My tunes', short_name: 'My tunes', url: '/#my-tunes' },
        ],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
