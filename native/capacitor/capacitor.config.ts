import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor wraps the SAME built web app (apps/web/dist) for Android (LOOP 6) and iOS (LOOP 7).
 * Run `pnpm sync` from this directory: it builds the web app, prepares www/ and syncs.
 */
const config: CapacitorConfig = {
  appId: 'com.architonixlabs.swara',
  appName: 'Swara',
  // apps/web/dist without the website-only files; see scripts/build-www.mjs.
  webDir: 'www',
  backgroundColor: '#0B0F1A',
  android: {
    allowMixedContent: false,
  },
  ios: {
    // The page pads itself with env(safe-area-inset-*).
    contentInset: 'never',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0B0F1A',
      showSpinner: false,
      androidSplashResourceName: 'ic_launcher_foreground',
    },
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      // Light icons on the dark page.
      style: 'DARK',
    },
  },
};

export default config;
