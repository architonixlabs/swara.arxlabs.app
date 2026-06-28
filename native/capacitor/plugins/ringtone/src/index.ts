import { registerPlugin } from '@capacitor/core';
import type { RingtonePlugin } from './definitions';

/**
 * The `Ringtone` plugin is registered under that name so it appears as
 * `window.Capacitor.Plugins.Ringtone`, which the web app's platform layer feature-detects.
 */
const Ringtone = registerPlugin<RingtonePlugin>('Ringtone', {
  web: () => import('./web').then((m) => new m.RingtoneWeb()),
});

export * from './definitions';
export { Ringtone };
