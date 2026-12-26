/** The sender's own first name, remembered on this device so it need not be typed again. */

import { normalizeFrom } from '@swara/core';

const KEY = 'swara.from';

export function loadSender(): string {
  try {
    return normalizeFrom(globalThis.localStorage?.getItem(KEY) ?? '');
  } catch {
    return ''; // Storage blocked: the name still works for this visit.
  }
}

export function rememberSender(name: string): void {
  try {
    if (name) globalThis.localStorage?.setItem(KEY, name);
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    // Not persisted.
  }
}
