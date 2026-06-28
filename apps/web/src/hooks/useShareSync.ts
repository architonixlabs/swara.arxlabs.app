/**
 * Two-way deep-link sync. On mount, hydrate the store from the URL (`?s=…`, or a legacy `#s=…`
 * link). On any change to the shareable state, update the query via `history.replaceState` (no
 * navigation, no page `#`).
 */

import { useEffect } from 'react';
import { encodeShareHash, decodeShareHash } from '@swara/core';
import { useStore, selectShareState, applyShareState } from '../state/store.js';

export function useShareSync(): void {
  // Hydrate once from the incoming URL (handles ?s=, &s=, and legacy #s=).
  useEffect(() => {
    const decoded = decodeShareHash(window.location.href);
    if (decoded) applyShareState(decoded);
  }, []);

  // Keep the query string in sync with the shareable state. Depend on the encoded string (not the
  // freshly-allocated object) so the effect only runs when the tune actually changes.
  const query = encodeShareHash(selectShareState(useStore()));
  useEffect(() => {
    // Strip any legacy hash and write the clean `?s=…` query on the current path.
    if (window.location.search !== query || window.location.hash) {
      history.replaceState(null, '', `${window.location.pathname}${query}`);
    }
  }, [query]);
}
