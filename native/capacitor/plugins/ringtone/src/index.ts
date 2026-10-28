import { registerPlugin } from '@capacitor/core';
import type { RingtonePlugin } from './definitions.js';

/**
 * The `Ringtone` plugin is registered under that name so it appears as
 * `window.Capacitor.Plugins.Ringtone`, which the web app's platform layer feature-detects.
 */
const Ringtone = registerPlugin<RingtonePlugin>('Ringtone', {
  web: () => import('./web.js').then((m) => new m.RingtoneWeb()),
});

export * from './definitions.js';
export { Ringtone };
