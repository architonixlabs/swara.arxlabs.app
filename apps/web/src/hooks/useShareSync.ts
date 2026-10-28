/**
 * Two-way deep-link sync. On mount, hydrate the store from the URL: a full base64 link (`?s=…`, or
 * legacy `#s=…`) wins; otherwise a clean text path (`/t/<name>[/<partner>]`). On change, write the
 * canonical URL via `history.replaceState` — a clean `/t/…` path for default settings, else `?s=…`.
 */

import { useEffect } from 'react';
import { decodeShareHash, decodeTunePath, isOccasionId, MAX_SHARE_TEXT_LENGTH } from '@swara/core';
import { useStore, selectShareState, selectShareTarget, applyShareState } from '../state/store.js';

export function useShareSync(): void {
  // Hydrate once from the incoming URL: legacy base64 `?s=` wins, else the clean `/t/…` path.
  useEffect(() => {
    const decoded = decodeShareHash(window.location.href) ?? decodeTunePath(window.location.href);
    if (decoded) {
      applyShareState(decoded);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const store = useStore.getState();
    if (window.location.pathname === '/share') {
      // PWA share target: the shared text (or title) becomes the tune; links are dropped.
      const shared = (params.get('text') || params.get('title') || '')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_SHARE_TEXT_LENGTH);
      if (shared) store.setText(shared);
    }
    // App shortcuts.
    if (params.get('surprise') === '1') store.surprise();
    const gift = params.get('gift');
    if (isOccasionId(gift)) store.setOccasion(gift);
  }, []);

  const share = selectShareState(useStore());

  // Keep the address bar in sync with the canonical share URL (clean `/t/…` path, or `?s=…`).
  const target = selectShareTarget(useStore());
  useEffect(() => {
    const next = target.startsWith('?') ? `/${target}` : target;
    const current = window.location.pathname + window.location.search;
    // Keep an in-page anchor (e.g. the "My tunes" shortcut) while the tune is still empty.
    const keepHash = next === '/t/' && window.location.hash ? window.location.hash : '';
    if (current !== next || (window.location.hash && !keepHash)) {
      history.replaceState(null, '', `${next}${keepHash}`);
    }
  }, [target]);

  // Reflect the current tune in the document title + description so a shared/bookmarked link and
  // JS-rendering crawlers (e.g. Googlebot) describe the actual melody. Pure DOM, no navigation.
  const display = share.partnerText ? `${share.text} × ${share.partnerText}` : share.text;
  useEffect(() => {
    document.title = display.trim()
      ? `${display} — as music on Swara`
      : 'Swara — hear your name as music';
    const desc = display.trim()
      ? `Hear “${display}” turned into a melody on Swara — type any name or sentence and play it as music.`
      : 'Type any name or sentence and hear it become music. Free, offline, no sign-up.';
    document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
  }, [display]);
}
