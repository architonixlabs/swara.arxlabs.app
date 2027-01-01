/**
 * Whether the flower is drawn in depth, and the one renderer that does it. The renderer is a
 * separate download, fetched after the flat flower is already on screen (ADR-0016).
 */

import type { DepthStage } from './DepthStage.js';

const KEY = 'swara.depth';

let can: boolean | undefined;
/** Whether the browser has WebGL 2 at all. Without it there is nothing to choose. */
export function depthPossible(): boolean {
  can ??= typeof WebGL2RenderingContext !== 'undefined';
  return can;
}

/** The person's own choice, or null when they have not made one. */
function saved(): boolean | null {
  try {
    const value = globalThis.localStorage?.getItem(KEY);
    return value === 'on' ? true : value === 'off' ? false : null;
  } catch {
    return null;
  }
}

/** Choice first; otherwise on, except where it would cost a small phone or a data plan too much. */
export function initialDepth(): boolean {
  if (!depthPossible()) return false;
  const choice = saved();
  if (choice !== null) return choice;
  const { connection, deviceMemory = 8 } = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  if (connection?.saveData || deviceMemory <= 2) return false;
  // Asked of a throwaway context: false where drawing would fall to the processor.
  const probe = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  return probe !== null;
}

export function rememberDepth(on: boolean): void {
  try {
    globalThis.localStorage?.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Not persisted; the choice still applies for this visit.
  }
}

let opening: Promise<DepthStage | null> | undefined;

/** The renderer, made once and shared by the page, the picture and the video. Null when it cannot run. */
export function loadDepth(): Promise<DepthStage | null> {
  opening ??= import('./DepthStage.js')
    .then((m) => m.DepthStage.open(false))
    .catch((error: unknown) => {
      console.warn('Swara: drawing the flower flat.', error);
      return null;
    });
  return opening;
}
