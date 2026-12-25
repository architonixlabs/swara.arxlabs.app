/**
 * "My tunes" — a small, device-local library. Each entry is a canonical `/t/…` share path, so it
 * is re-validated by the same hardened decoder as an incoming link on every load. Nothing leaves
 * the device; storage failures (private mode, quota, blocked site data) degrade to an empty list.
 */

import { decodeTunePath, encodeTunePath, type ShareState } from '@swara/core';

const KEY = 'swara.library.v1';
/** Oldest entries fall off beyond this. */
export const LIBRARY_LIMIT = 50;

export interface SavedTune {
  /** Canonical share path — also the identity of the entry. */
  readonly path: string;
  readonly state: ShareState;
  /** Epoch milliseconds (display only). */
  readonly savedAt: number;
}

interface StoredEntry {
  path: string;
  savedAt: number;
}

export function loadLibrary(): SavedTune[] {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return [];
    const entries = JSON.parse(raw) as unknown;
    if (!Array.isArray(entries)) return [];
    const out: SavedTune[] = [];
    for (const e of entries as Partial<StoredEntry>[]) {
      if (typeof e?.path !== 'string' || typeof e.savedAt !== 'number') continue;
      const state = decodeTunePath(e.path);
      if (state) out.push({ path: encodeTunePath(state), state, savedAt: e.savedAt });
    }
    return out.slice(0, LIBRARY_LIMIT);
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses to store (private mode, quota, blocked site data). */
function persist(tunes: readonly SavedTune[]): boolean {
  try {
    const entries: StoredEntry[] = tunes.map(({ path, savedAt }) => ({ path, savedAt }));
    globalThis.localStorage.setItem(KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

/** Add (or move to the top) a tune; returns the new list, or null when it could not be stored. */
export function addToLibrary(tunes: readonly SavedTune[], state: ShareState): SavedTune[] | null {
  const path = encodeTunePath(state);
  const next = [
    { path, state, savedAt: Date.now() },
    ...tunes.filter((t) => t.path !== path),
  ].slice(0, LIBRARY_LIMIT);
  return persist(next) ? next : null;
}

export function removeFromLibrary(tunes: readonly SavedTune[], path: string): SavedTune[] {
  const next = tunes.filter((t) => t.path !== path);
  persist(next);
  return next;
}
