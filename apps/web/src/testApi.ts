/**
 * Automation/debug surface — exposes the deterministic render path on `window.__swara` so the
 * Playwright export suite can exercise the real `OfflineAudioContext` pipeline. Harmless and
 * dependency-free; the app is local-first with no secrets.
 */

import type { Score } from '@swara/core';
import { encodeShareHash, decodeShareHash } from '@swara/core';
import { selectScore, useStore } from './state/store.js';
import { exportWav, exportMp3, exportRingtone, singlePassDuration } from './audio/offlineRender.js';

export const __swara = {
  currentScore: (): Score => selectScore(useStore.getState()),
  exportWav,
  exportMp3,
  exportRingtone,
  singlePassDuration,
  encodeShareHash,
  decodeShareHash,
};

declare global {
  interface Window {
    __swara: typeof __swara;
  }
}

window.__swara = __swara;
