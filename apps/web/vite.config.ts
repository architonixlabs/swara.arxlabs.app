import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Mirror production's framing headers (deploy/nginx.conf) on `vite preview`, so the e2e suite
 * sees what browsers see in production: only `/embed/` may be framed (ADR-0009).
 */
function productionFramingHeaders(): Plugin {
  return {
    name: 'swara-production-framing-headers',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const embed = req.url?.startsWith('/embed/') ?? false;
        res.setHeader('Content-Security-Policy', `frame-ancestors ${embed ? '*' : "'none'"}`);
        if (!embed) res.setHeader('X-Frame-Options', 'DENY');
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    productionFramingHeaders(),
    // Installable, offline-first PWA. The engine + vendored lamejs are part of the JS bundle,
    // so precaching the build assets caches them too (works fully offline).
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png', 'og.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        navigateFallback: '/index.html',
        // Embeds must come from the network: the cached app shell carries headers that forbid
        // framing, so serving /embed/ from it blocks every embed once the worker is active.
        navigateFallbackDenylist: [/^\/embed\//],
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
