/**
 * Two-way deep-link sync. On mount, hydrate the store from `location.hash` (`#s=…`). On any
 * change to the shareable state, update the hash via `history.replaceState` (no navigation).
 */

import { useEffect } from 'react';
import { encodeShareHash, decodeShareHash } from '@swara/core';
import { useStore, selectShareState, applyShareState } from '../state/store.js';

export function useShareSync(): void {
  // Hydrate once from the incoming URL.
  useEffect(() => {
    const decoded = decodeShareHash(window.location.hash);
    if (decoded) applyShareState(decoded);
  }, []);

  // Keep the hash in sync with the shareable state (depend on the encoded string, not the
  // freshly-allocated object, so the effect only runs when the tune actually changes).
  const hash = encodeShareHash(selectShareState(useStore()));
  useEffect(() => {
    if (window.location.hash !== hash) {
      history.replaceState(null, '', hash);
    }
  }, [hash]);
}
