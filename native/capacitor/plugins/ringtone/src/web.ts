import { WebPlugin } from '@capacitor/core';
import type { RingtonePlugin } from './definitions.js';

/** Web/iOS fallback: no programmatic ringtone. The app saves the file and shows guidance. */
export class RingtoneWeb extends WebPlugin implements RingtonePlugin {
  async setRingtone(): Promise<{ ok: boolean }> {
    return { ok: false };
  }
}
