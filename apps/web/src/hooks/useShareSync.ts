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

  const share = selectShareState(useStore());

  // Keep the query string in sync with the shareable state. Depend on the encoded string (not the
  // freshly-allocated object) so the effect only runs when the tune actually changes.
  const query = encodeShareHash(share);
  useEffect(() => {
    // Strip any legacy hash and write the clean `?s=…` query on the current path.
    if (window.location.search !== query || window.location.hash) {
      history.replaceState(null, '', `${window.location.pathname}${query}`);
    }
  }, [query]);

  // Reflect the current tune in the document title + description so a shared/bookmarked link and
  // JS-rendering crawlers (e.g. Googlebot) describe the actual melody. Pure DOM, no navigation.
  const display = share.partnerText ? `${share.text} × ${share.partnerText}` : share.text;
  useEffect(() => {
    document.title = display.trim() ? `${display} — as music on Swara` : 'Swara — hear your name as music';
    const desc = display.trim()
      ? `Hear “${display}” turned into a melody on Swara — type any name or sentence and play it as music.`
      : 'Type any name or sentence and hear it become music. Free, offline, no sign-up.';
    document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
  }, [display]);
}
