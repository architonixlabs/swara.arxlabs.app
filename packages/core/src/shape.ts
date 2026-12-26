/**
 * Tune shape: one truthful label for the contour of a melody, plus the facts behind it. Pure and
 * deterministic, read straight from the note list, so the same words in the same mood always get
 * the same label. It describes the tune, never the person (ADR-0014).
 */

import type { NoteStep, Sequence } from './sequence.js';

export type TuneShape =
  'hoverer' | 'climber' | 'slider' | 'hill' | 'valley' | 'zigzag' | 'leaper' | 'walker';

export const TUNE_SHAPES: readonly TuneShape[] = [
  'hoverer',
  'climber',
  'slider',
  'hill',
  'valley',
  'zigzag',
  'leaper',
  'walker',
];

/** A melody needs this many notes before its contour means anything. */
export const MIN_SHAPE_NOTES = 3;
/** Semitones: a tune that stays within this range hovers. */
export const HOVER_SPAN = 4;
/** Semitones between the ends for a tune to count as rising or falling. */
export const TREND_STEP = 5;
/** Semitones a hill's top (or a valley's floor) must stand clear of both ends. */
export const PEAK_CLEARANCE = 4;
/** Semitones from one note to the next that count as a leap. */
export const LEAP_STEP = 5;

export interface TuneReading {
  readonly shape: TuneShape;
  /** How many notes are sung. */
  readonly notes: number;
  /** Semitones from the first note to the last; negative when it ends lower. */
  readonly net: number;
  /** Semitones between the lowest and highest note. */
  readonly span: number;
  /** The melody's pitches in order, for drawing its line. */
  readonly contour: readonly number[];
}

function shapeOf(m: readonly number[]): TuneShape {
  const last = m.length - 1;
  const first = m[0]!;
  const end = m[last]!;
  const hi = Math.max(...m);
  const lo = Math.min(...m);
  const net = end - first;
  if (hi - lo <= HOVER_SPAN) return 'hoverer';

  const moves: number[] = [];
  for (let i = 1; i < m.length; i++) moves.push(m[i]! - m[i - 1]!);
  const ups = moves.filter((d) => d > 0).length;
  const downs = moves.filter((d) => d < 0).length;
  if (downs === 0 && net >= TREND_STEP) return 'climber';
  if (ups === 0 && net <= -TREND_STEP) return 'slider';

  const top = m.indexOf(hi);
  if (top > 0 && top < last && hi - first >= PEAK_CLEARANCE && hi - end >= PEAK_CLEARANCE) {
    return 'hill';
  }
  const floor = m.indexOf(lo);
  if (floor > 0 && floor < last && first - lo >= PEAK_CLEARANCE && end - lo >= PEAK_CLEARANCE) {
    return 'valley';
  }

  const turns = moves.filter((d) => d !== 0);
  let flips = 0;
  for (let i = 1; i < turns.length; i++) {
    if (Math.sign(turns[i]!) !== Math.sign(turns[i - 1]!)) flips += 1;
  }
  if (turns.length >= 3 && flips >= turns.length - 1) return 'zigzag';
  if (moves.filter((d) => Math.abs(d) >= LEAP_STEP).length * 2 >= moves.length) return 'leaper';
  if (net >= TREND_STEP) return 'climber';
  if (net <= -TREND_STEP) return 'slider';
  return 'walker';
}

/** Read a melody's shape, or null when it has too few notes to have one. */
export function readTune(seq: Sequence): TuneReading | null {
  const contour = seq.steps.filter((s): s is NoteStep => s.kind === 'note').map((s) => s.midi);
  if (contour.length < MIN_SHAPE_NOTES) return null;
  return {
    shape: shapeOf(contour),
    notes: contour.length,
    net: contour[contour.length - 1]! - contour[0]!,
    span: Math.max(...contour) - Math.min(...contour),
    contour,
  };
}
