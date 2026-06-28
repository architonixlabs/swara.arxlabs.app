import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Minimal PWA wiring for LOOP 0; full offline strategy + assets land in LOOP 5.
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Swara',
        short_name: 'Swara',
        description: 'Turn a name or sentence into melodious music and ringtones.',
        theme_color: '#0D3A66',
        background_color: '#0A0A0A',
        display: 'standalone',
        icons: [],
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
