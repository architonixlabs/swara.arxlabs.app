/**
 * Two-way deep-link sync. On mount, hydrate the store from the URL: a full base64 link (`?s=…`, or
 * legacy `#s=…`) wins; otherwise a clean text path (`/t/<name>[/<partner>]`). On change, write the
 * canonical `/t/…` path via `history.replaceState`.
 *
 * A tab that made or edited its tune marks its history entry, so a reload shows the full page while
 * a link opened from someone else shows the recipient view (ADR-0013).
 */

import { useEffect, useLayoutEffect } from 'react';
import {
  buildSequence,
  decodeShareHash,
  decodeTunePath,
  isOccasionId,
  clipShareText,
  type ShareState,
} from '@swara/core';
import { useStore, selectShareTarget, applyShareState } from '../state/store.js';
import { chooseOccasion } from '../state/wish.js';
import { useT } from '../i18n/index.js';

const tuneInUrl = (): ShareState | null =>
  decodeShareHash(window.location.href) ?? decodeTunePath(window.location.href);

const isOwnEntry = (): boolean =>
  (history.state as { swaraOwn?: boolean } | null)?.swaraOwn === true;

/** The tune in the address this page was opened with, if any. */
export function tuneFromLink(): ShareState | null {
  return tuneInUrl();
}

/** True when this page was opened from a link to someone's playable tune. */
export function arrivedFromLink(): boolean {
  if (isOwnEntry()) return false;
  const tune = tuneInUrl();
  return Boolean(
    tune && buildSequence(tune.text, tune.scale, tune.root).steps.some((s) => s.kind === 'note'),
  );
}

export function useShareSync(own: boolean): void {
  const t = useT();

  // Before the first paint, so a shared tune never flashes an empty page.
  useLayoutEffect(() => {
    const decoded = tuneInUrl();
    if (decoded) {
      applyShareState(decoded);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const store = useStore.getState();
    if (window.location.pathname === '/share') {
      // PWA share target: the shared text (or title) becomes the tune; links are dropped.
      const shared = clipShareText(
        (params.get('text') || params.get('title') || '')
          .replace(/https?:\/\/\S+/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      );
      if (shared) store.setText(shared);
    }
    // App shortcuts.
    if (params.get('surprise') === '1') store.surprise();
    const gift = params.get('gift');
    if (isOccasionId(gift)) chooseOccasion(gift);
  }, []);

  // Keep the address bar in sync with the canonical share URL.
  const target = useStore(selectShareTarget);
  useEffect(() => {
    const next = selectShareTarget(useStore.getState());
    const current = window.location.pathname + window.location.search;
    // Keep an in-page anchor (e.g. the "My tunes" shortcut) while the tune is still empty.
    const keepHash = next === '/t/' && window.location.hash ? window.location.hash : '';
    const moved = current !== next || (window.location.hash !== '' && !keepHash);
    if (moved || (own && !isOwnEntry())) {
      history.replaceState(own ? { swaraOwn: true } : history.state, '', `${next}${keepHash}`);
    }
  }, [target, own]);

  // Reflect the current tune in the document title + description so a shared/bookmarked link and
  // JS-rendering crawlers (e.g. Googlebot) describe the actual melody. Pure DOM, no navigation.
  const name = useStore((s) => (s.partnerText ? `${s.text} × ${s.partnerText}` : s.text)).trim();
  useEffect(() => {
    document.title = name ? t('title.tune', { name }) : t('title.home');
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', name ? t('description.tune', { name }) : t('description.home'));
  }, [name, t]);
}
