/**
 * @swara/core — the platform-agnostic Swara audio algorithm.
 *
 * Pure TypeScript: no DOM, no React, no Web-Audio nodes. The live web engine and the offline
 * renderers both consume this module, so the audio algorithm has exactly one home.
 *
 * LOOP 0 shipped the placeholder surface; LOOP 1 adds the music-theory primitives.
 * Remaining exports (sequence, arrangement, render, encode-*, share) land from LOOP 2.
 */

export * from './theory.js';
export * from './indic.js';
export * from './sequence.js';
export * from './arrangement.js';
export * from './greeting.js';
export * from './paint.js';
export * from './scene.js';
export * from './friends.js';
export * from './card.js';
export * from './encode-wav.js';
export * from './encode-mp3.js';
export * from './share.js';
export * from './occasion.js';
export * from './encode-midi.js';
export * from './portrait.js';
export * from './encode-gif.js';
export * from './shape.js';
export * from './fit.js';

/** Package identity, used by smoke tests and diagnostics. */
export const CORE_NAME = '@swara/core' as const;
export const CORE_VERSION = '1.2.0' as const;

export interface CoreInfo {
  readonly name: typeof CORE_NAME;
  readonly version: typeof CORE_VERSION;
}

/** Returns the core package identity. Deterministic — same output every call. */
export function coreInfo(): CoreInfo {
  return { name: CORE_NAME, version: CORE_VERSION };
}
export * from './dates.js';
export * from './voice.js';
