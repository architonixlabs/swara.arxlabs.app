/**
 * Anonymous global tally — two integers (visits, plays), no per-user data, no cookies, no IPs.
 * Kept in memory (single-threaded Node = atomic increments) and flushed to a JSON file on a volume
 * so it survives restarts. This is a global counter, not user tracking.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Counts {
  visits: number;
  plays: number;
}

const FILE = process.env.COUNTER_FILE ?? '/data/counter.json';

let counts: Counts = { visits: 0, plays: 0 };
let dirty = false;

function load(): void {
  try {
    if (existsSync(FILE)) {
      const parsed = JSON.parse(readFileSync(FILE, 'utf8')) as Partial<Counts>;
      counts = { visits: Number(parsed.visits) || 0, plays: Number(parsed.plays) || 0 };
    }
  } catch (err) {
    console.warn('[counter] could not load, starting at zero:', err);
  }
}

function flush(): void {
  if (!dirty) return;
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, JSON.stringify(counts));
    dirty = false;
  } catch (err) {
    console.error('[counter] flush failed:', err);
  }
}

load();
const timer = setInterval(flush, 5000);
timer.unref();
process.on('SIGTERM', flush);
process.on('SIGINT', flush);

export function getCounts(): Counts {
  return { ...counts };
}

export function bump(kind: 'visit' | 'play'): Counts {
  if (kind === 'visit') counts.visits += 1;
  else counts.plays += 1;
  dirty = true;
  return { ...counts };
}
