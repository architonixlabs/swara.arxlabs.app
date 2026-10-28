/**
 * Anonymous global tally — two integers (visits, plays), no per-user data, no cookies, no IPs.
 * Kept in memory (single-threaded Node = atomic increments) and flushed to a JSON file on a volume
 * so it survives restarts. This is a global counter, not user tracking.
 */

import { readCounts, writeCountsAtomic, type Counts } from './counter-store.js';

export type { Counts } from './counter-store.js';

const FILE = process.env.COUNTER_FILE ?? '/data/counter.json';

let counts: Counts = { visits: 0, plays: 0 };
let dirty = false;

function load(): void {
  try {
    counts = readCounts(FILE);
  } catch (err) {
    console.warn('[counter] could not load, starting at zero:', err);
  }
}

export function flushCounts(): void {
  if (!dirty) return;
  try {
    writeCountsAtomic(FILE, counts);
    dirty = false;
  } catch (err) {
    console.error('[counter] flush failed:', err);
  }
}

load();
const timer = setInterval(flushCounts, 5000);
timer.unref();

/** Stop periodic work and synchronously persist the last accepted mutation. */
export function stopCounterPersistence(): void {
  clearInterval(timer);
  flushCounts();
}

export function getCounts(): Counts {
  return { ...counts };
}

export function bump(kind: 'visit' | 'play'): Counts {
  if (kind === 'visit') counts.visits += 1;
  else counts.plays += 1;
  dirty = true;
  return { ...counts };
}
