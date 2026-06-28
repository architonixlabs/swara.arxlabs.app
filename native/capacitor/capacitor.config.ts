import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor wraps the SAME built web app (apps/web/dist) for Android (LOOP 6) and iOS (LOOP 7).
 * Run `pnpm --filter @swara/web build` first, then `cap sync` from this directory.
 */
const config: CapacitorConfig = {
  appId: 'com.architonixlabs.swara',
  appName: 'Swara',
  // Relative to this directory; the web build output.
  webDir: '../../apps/web/dist',
  backgroundColor: '#0A0A0A',
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'always',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0A0A0A',
      showSpinner: false,
    },
  },
};

export default config;
