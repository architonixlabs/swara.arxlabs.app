import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Production's CSP, read from deploy/nginx.conf — the single source of truth. */
function productionCsp(frameAncestors: string): string {
  const conf = readFileSync(
    fileURLToPath(new URL('../../deploy/nginx.conf', import.meta.url)),
    'utf8',
  );
  const csp = /add_header Content-Security-Policy "([^"]+)"/.exec(conf)?.[1];
  if (!csp) throw new Error('deploy/nginx.conf: Content-Security-Policy header not found');
  return csp.replace('$swara_frame_ancestors', frameAncestors);
}

/**
 * Serve `vite preview` with production's security headers (deploy/nginx.conf), so the e2e suite
 * runs under the real CSP and framing rules: only `/embed/` may be framed (ADR-0009).
 */
function productionSecurityHeaders(): Plugin {
  return {
    name: 'swara-production-security-headers',
    configurePreviewServer(server) {
      const page = productionCsp("'none'");
      const embedPage = productionCsp('*');
      server.middlewares.use((req, res, next) => {
        const embed = req.url?.startsWith('/embed/') ?? false;
        res.setHeader('Content-Security-Policy', embed ? embedPage : page);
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
    productionSecurityHeaders(),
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
        name: 'Swara by Architonix Labs LLP',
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
    // Never inline fonts as data: URIs — production's CSP allows fonts from 'self' only, so small
    // inlined subsets (e.g. Fredoka latin-ext) were blocked. Other small assets inline as usual.
    assetsInlineLimit: (filePath) => (/\.(?:woff2?|ttf|otf)$/i.test(filePath) ? false : undefined),
  },
});
