import type { SaveResult } from '../platform/index.js';
import type { Translate } from '../i18n/index.js';

/** A save outcome as a toast, e.g. "Saved MIDI" / "MIDI save cancelled". */
export function outcomeMessage(t: Translate, where: SaveResult['where'], label: string): string {
  if (where === 'shared') return t('export.shared', { label });
  if (where === 'downloaded') return t('export.downloaded', { label });
  if (where === 'saved') return t('export.saved', { label });
  return t('export.cancelled', { label });
}
