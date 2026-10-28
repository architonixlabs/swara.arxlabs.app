/**
 * Automation/debug surface — exposes the deterministic render path on `window.__swara` so the
 * Playwright export suite can exercise the real `OfflineAudioContext` pipeline. Harmless and
 * dependency-free; the app is local-first with no secrets.
 */

import type { Score } from '@swara/core';
import {
  encodeShareHash,
  decodeShareHash,
  encodeTunePath,
  decodeTunePath,
  encodeMidi,
} from '@swara/core';
import { selectScore, selectSequence, selectPartnerSequence, useStore } from './state/store.js';
import { exportWav, exportMp3, exportRingtone, singlePassDuration } from './audio/offlineRender.js';
import { renderShareCard } from './viz/shareCard.js';
import { videoFormat } from './video/recordVideo.js';
import { renderKeepsake } from './viz/keepsake.js';

export const __swara = {
  currentScore: (): Score => selectScore(useStore.getState()),
  partnerStep: (): number | null => useStore.getState().currentPartnerStep,
  exportWav,
  exportMp3,
  exportRingtone,
  singlePassDuration,
  encodeShareHash,
  decodeShareHash,
  encodeTunePath,
  decodeTunePath,
  encodeMidi,
  videoFormat,
  renderKeepsake,
  renderCard: (): Promise<Uint8Array> => {
    const s = useStore.getState();
    return renderShareCard(selectSequence(s), selectPartnerSequence(s));
  },
};

declare global {
  interface Window {
    __swara: typeof __swara;
  }
}

window.__swara = __swara;
