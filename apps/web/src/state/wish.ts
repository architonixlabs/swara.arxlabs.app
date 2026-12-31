/** Wishing somebody: an occasion brings its scene, its melody, its sound and a ready wish. */

import type { OccasionId } from '@swara/core';
import { translate } from '../i18n/index.js';
import type { Lang } from '../i18n/lang.js';
import { useStore, type SwaraState } from './store.js';

const ready = (lang: Lang, occasion: OccasionId): string => translate(lang, `wish.${occasion}`);

/** A ready wish left as it was belongs to its occasion and language; written words are kept. */
function isUntouched({ message, occasion, lang }: SwaraState): boolean {
  const written = message.trim();
  return written === '' || (occasion !== null && written === ready(lang, occasion));
}

/** Choose an occasion with its ready wish, or go back to a plain tune with null. */
export function chooseOccasion(occasion: OccasionId | null): void {
  const s = useStore.getState();
  if (isUntouched(s)) s.setMessage(occasion ? ready(s.lang, occasion) : '');
  s.setOccasion(occasion);
}

export function chooseLang(lang: Lang): void {
  const s = useStore.getState();
  if (s.occasion && s.message.trim() && isUntouched(s)) s.setMessage(ready(lang, s.occasion));
  s.setLang(lang);
}

/** Start a wish for one person. */
export function wishFor(name: string, occasion: OccasionId): void {
  const s = useStore.getState();
  s.setText(name);
  s.setPartnerText('');
  s.setVoice(null);
  chooseOccasion(occasion);
}

/** The next name: the wish, the sound and the sender stay. A recorded voice may say the old name. */
export function wishSomeoneElse(): void {
  const s = useStore.getState();
  s.setText('');
  s.setPartnerText('');
  s.setVoice(null);
}
