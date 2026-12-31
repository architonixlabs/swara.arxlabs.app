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
  buildPortrait,
} from '@swara/core';
import {
  applyShareState,
  selectScore,
  selectSequence,
  selectPartnerSequence,
  useStore,
} from './state/store.js';
import { exportWav, exportMp3, exportRingtone, singlePassDuration } from './audio/offlineRender.js';
import { renderShareCard } from './viz/shareCard.js';
import { videoFormat } from './video/recordVideo.js';
import { renderKeepsake } from './viz/keepsake.js';
import { flowerPalette, renderPortraitGif, renderPortraitPng } from './viz/portrait.js';

export const __swara = {
  currentScore: (): Score => selectScore(useStore.getState()),
  partnerStep: (): number | null => useStore.getState().currentPartnerStep,
  open: applyShareState,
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
  /** The current tune's keepsake page, with or without the duet's second name. */
  keepsakeOfCurrent: (duet: boolean): Promise<Uint8Array> => {
    const s = useStore.getState();
    return renderKeepsake({
      lead: selectSequence(s),
      partner: duet ? selectPartnerSequence(s) : undefined,
      headline: 'The song of',
      name: s.text,
      details: '',
      url: 'https://swara.arxlabs.app/t/x',
    });
  },
  renderPortrait: (kind: 'gif' | 'png'): Promise<Uint8Array> => {
    const s = useStore.getState();
    const portrait = buildPortrait(selectScore(s), selectSequence(s), selectPartnerSequence(s));
    const render = kind === 'gif' ? renderPortraitGif : renderPortraitPng;
    return render(portrait, flowerPalette(s.scale, s.instrument), s.text);
  },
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
