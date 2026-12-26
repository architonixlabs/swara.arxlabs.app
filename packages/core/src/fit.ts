/**
 * Duet fit: how two names' tunes sit together, counted beat by beat from the notes that sound at
 * the same time. A count, not a score, and about the two tunes, never the two people (ADR-0014).
 */

import type { Sequence } from './sequence.js';

/** Intervals (semitones, mod 12) that sound settled together: unison, thirds, fourth, fifth, sixths. */
export const AGREEING_INTERVALS: ReadonlySet<number> = new Set([0, 3, 4, 5, 7, 8, 9]);
/** Fewer shared beats than this is too little to put a word on. */
export const MIN_FIT_BEATS = 6;
/** Share of agreeing beats, in percent, from which a duet is smooth, or sweet. */
export const SMOOTH_PERCENT = 85;
export const SWEET_PERCENT = 60;

export type FitBand = 'smooth' | 'sweet' | 'bold';

export interface DuetFit {
  /** Beats (eighth-note units) on which both names sing. */
  readonly shared: number;
  /** Shared beats whose two notes agree. */
  readonly agree: number;
  /** Shared beats on which both sing the very same note name. */
  readonly meet: number;
  /** A word for the blend, or null when too few beats are shared to say. */
  readonly band: FitBand | null;
}

/** The note sounding on each eighth-note unit. */
function soundingByUnit(seq: Sequence): Map<number, number> {
  const out = new Map<number, number>();
  for (const step of seq.steps) {
    if (step.kind !== 'note') continue;
    for (let u = 0; u < step.units; u++) out.set(step.startUnit + u, step.midi);
  }
  return out;
}

/** Count how the two tunes fit, or null when they never sound together. */
export function duetFit(lead: Sequence, partner: Sequence): DuetFit | null {
  const a = soundingByUnit(lead);
  const b = soundingByUnit(partner);
  let shared = 0;
  let agree = 0;
  let meet = 0;
  for (const [unit, midi] of a) {
    const other = b.get(unit);
    if (other === undefined) continue;
    const interval = Math.abs(midi - other) % 12;
    shared += 1;
    if (AGREEING_INTERVALS.has(interval)) agree += 1;
    if (interval === 0) meet += 1;
  }
  if (shared === 0) return null;
  const percent = (agree * 100) / shared;
  const band: FitBand | null =
    shared < MIN_FIT_BEATS
      ? null
      : percent >= SMOOTH_PERCENT
        ? 'smooth'
        : percent >= SWEET_PERCENT
          ? 'sweet'
          : 'bold';
  return { shared, agree, meet, band };
}
