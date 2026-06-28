/**
 * @swara/core — the platform-agnostic Swara audio algorithm.
 *
 * Pure TypeScript: no DOM, no React, no Web-Audio nodes. The live web engine and the offline
 * renderers both consume this module, so the audio algorithm has exactly one home.
 *
 * LOOP 0 ships only this placeholder surface to prove the build + test wiring is green.
 * Real exports (theory, sequence, arrangement, render, encode-*, share) land from LOOP 1.
 */

/** Package identity, used by smoke tests and diagnostics. */
export const CORE_NAME = '@swara/core' as const;
export const CORE_VERSION = '0.0.0' as const;

export interface CoreInfo {
  readonly name: typeof CORE_NAME;
  readonly version: typeof CORE_VERSION;
}

/** Returns the core package identity. Deterministic — same output every call. */
export function coreInfo(): CoreInfo {
  return { name: CORE_NAME, version: CORE_VERSION };
}
