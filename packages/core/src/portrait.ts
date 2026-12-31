/**
 * Sound portrait — turns a tune into the geometry of a flower: one ring of petals per sung note,
 * the first note at the centre. Pure and deterministic; the web app only paints this model, so the
 * same words and settings always grow the same flower (ADR-0012).
 */

import type { Score, ToneEvent } from './arrangement.js';
import type { NoteStep, Sequence } from './sequence.js';

/** Rings stay legible up to this many; longer texts are sampled evenly across the whole tune. */
export const MAX_PORTRAIT_RINGS = 40;
/** Petal colours a palette must provide. */
export const PORTRAIT_COLORS = 5;

export interface PortraitRing {
  /** Petals in this ring. */
  readonly petals: number;
  /** Inner and outer radius, as fractions of the flower's radius. */
  readonly base: number;
  readonly tip: number;
  /** Petal width factor, 0..1. */
  readonly width: number;
  /** Long (2-unit) notes open double petals; short ones use one of four narrow shapes. */
  readonly long: boolean;
  readonly shape: 0 | 1 | 2 | 3;
  /** Rotation in petal steps, so neighbouring rings interlock. */
  readonly turn: number;
  /** Palette indices: by pitch for the petal, by letter for its inner mark. */
  readonly color: number;
  readonly inner: number;
  /** When the note sounds, seconds from the start of the tune. */
  readonly time: number;
  readonly duration: number;
  /** The letter (or source syllable) shown at the centre while it sounds. */
  readonly glyph: string;
  /** Greetings only: when the same note sounds again. */
  readonly again?: readonly number[];
}

export interface Portrait {
  readonly rings: readonly PortraitRing[];
  /** Petals in an inner ring; the whole text decides it. */
  readonly fold: number;
  /** Times of the main drum strokes, which ripple the outer dots. */
  readonly beats: readonly number[];
  /** Seconds until the last ring has opened. */
  readonly bloomSec: number;
}

/** Stable FNV-1a hash over code points. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (const char of text) h = Math.imul(h ^ char.codePointAt(0)!, 0x01000193) >>> 0;
  return h;
}

const normal = (text: string): string => text.normalize('NFC').trim().toLowerCase();

interface Sung {
  readonly note: NoteStep;
  readonly event: ToneEvent;
  readonly again: number[];
}

/** Notes in the order they are sung. In a duet both voices share one flower. */
function sungNotes(score: Score, lead: Sequence, partner?: Sequence): Sung[] {
  const sung: Sung[] = [];
  const first = new Map<NoteStep, Sung>();
  for (const event of score.events) {
    if (event.type !== 'melody' || event.stepIndex === undefined) continue;
    const step = (event.voice === 2 ? partner : lead)?.steps[event.stepIndex];
    if (step?.kind !== 'note') continue;
    // A greeting says the name more than once; the flower has one ring for each of its notes.
    const known = first.get(step);
    if (known) known.again.push(event.time);
    else {
      const entry = { note: step, event, again: [] };
      first.set(step, entry);
      sung.push(entry);
    }
  }
  return sung; // score events are already sorted by time
}

export function buildPortrait(score: Score, lead: Sequence, partner?: Sequence): Portrait {
  const all = sungNotes(score, lead, partner);
  const count = Math.min(all.length, MAX_PORTRAIT_RINGS);
  const sung = Array.from({ length: count }, (_, i) => all[Math.floor((i * all.length) / count)]!);

  const seed = hash(partner ? `${normal(lead.text)}\n${normal(partner.text)}` : normal(lead.text));
  const fold = 6 + (seed % 5);
  const pitches = [...new Set(sung.map((s) => s.note.midi))].sort((a, b) => a - b);
  const low = pitches[0] ?? 0;
  const span = Math.max(1, (pitches[pitches.length - 1] ?? 0) - low);
  const units = sung.reduce((sum, s) => sum + s.note.units, 0);

  let reached = 0;
  const rings = sung.map(({ note, event, again }, k): PortraitRing => {
    reached += note.units;
    const letter = note.char.normalize('NFD').toLowerCase().codePointAt(0)!;
    const height = (note.midi - low) / span;
    const tip = 0.2 + 0.74 * Math.pow(reached / units, 0.82);
    const length = Math.min(tip - 0.03, 0.13 + 0.1 * height + 0.5 / count);
    return {
      petals: tip > 0.62 ? fold * 2 : fold,
      base: tip - length,
      tip,
      width: 0.62 + ((letter * 13) % 5) * 0.09,
      long: note.units >= 2,
      shape: (letter % 4) as 0 | 1 | 2 | 3,
      turn: (k % 2) * 0.5,
      color:
        pitches.length > 1
          ? Math.round((pitches.indexOf(note.midi) / (pitches.length - 1)) * (PORTRAIT_COLORS - 1))
          : 0,
      inner: (letter + k) % PORTRAIT_COLORS,
      time: event.time,
      duration: event.duration,
      glyph: note.source ?? note.char,
      ...(again.length > 0 ? { again } : {}),
    };
  });

  return {
    rings,
    fold,
    beats: score.events
      .filter((e) => e.type === 'drum' && e.drum !== 'hat' && e.drum !== 'ti')
      .map((e) => e.time),
    bloomSec: count > 0 ? rings[count - 1]!.time + 0.7 : 0,
  };
}
