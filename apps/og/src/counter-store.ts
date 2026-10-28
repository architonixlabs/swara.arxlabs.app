/** Durable storage helpers for the anonymous aggregate counter. */

import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Counts {
  visits: number;
  plays: number;
}

function safeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

export function parseCounts(json: string): Counts {
  const parsed = JSON.parse(json) as { visits?: unknown; plays?: unknown };
  return { visits: safeCount(parsed.visits), plays: safeCount(parsed.plays) };
}

export function readCounts(file: string): Counts {
  if (!existsSync(file)) return { visits: 0, plays: 0 };
  return parseCounts(readFileSync(file, 'utf8'));
}

/** Write beside the destination, then atomically replace it so a crash cannot leave partial JSON. */
export function writeCountsAtomic(file: string, counts: Counts): void {
  const dir = dirname(file);
  const temp = `${file}.${process.pid}.tmp`;
  mkdirSync(dir, { recursive: true });
  try {
    writeFileSync(temp, JSON.stringify(counts), { encoding: 'utf8', mode: 0o600 });
    renameSync(temp, file);
  } catch (err) {
    try {
      rmSync(temp, { force: true });
    } catch {
      // Preserve the original persistence error.
    }
    throw err;
  }
}
