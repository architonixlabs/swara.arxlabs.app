/**
 * Music-theory primitives for Swara — scales, key roots, and MIDI helpers.
 *
 * Pure and deterministic. All constants are reproduced exactly from CLAUDE.md §4 and are the
 * single source of truth consumed by the sequence/arrangement/render layers.
 */

/** The eight selectable scales (a.k.a. "moods"). */
export type ScaleName =
  | 'pentatonic-major'
  | 'pentatonic-minor'
  | 'major'
  | 'minor'
  | 'dorian'
  | 'lydian'
  | 'hirajoshi'
  | 'blues';

export interface ScaleDef {
  readonly name: ScaleName;
  /** Semitone offsets from the key root. */
  readonly semitones: readonly number[];
  /** True for "minor-ish" moods — drives chord-set and harmony choices downstream. */
  readonly minor: boolean;
}

/**
 * Scale table — semitone offsets and the minor-ish flag, exactly per §4.
 * Minor-ish: pentatonic-minor, minor, dorian, hirajoshi, blues.
 */
export const SCALES: Readonly<Record<ScaleName, ScaleDef>> = {
  'pentatonic-major': { name: 'pentatonic-major', semitones: [0, 2, 4, 7, 9], minor: false },
  'pentatonic-minor': { name: 'pentatonic-minor', semitones: [0, 3, 5, 7, 10], minor: true },
  major: { name: 'major', semitones: [0, 2, 4, 5, 7, 9, 11], minor: false },
  minor: { name: 'minor', semitones: [0, 2, 3, 5, 7, 8, 10], minor: true },
  dorian: { name: 'dorian', semitones: [0, 2, 3, 5, 7, 9, 10], minor: true },
  lydian: { name: 'lydian', semitones: [0, 2, 4, 6, 7, 9, 11], minor: false },
  hirajoshi: { name: 'hirajoshi', semitones: [0, 2, 3, 7, 8], minor: true },
  blues: { name: 'blues', semitones: [0, 3, 5, 6, 7, 10], minor: true },
} as const;

/** All scale names, in declaration order (useful for UI menus). */
export const SCALE_NAMES: readonly ScaleName[] = Object.keys(SCALES) as ScaleName[];

/** Selectable musical keys. */
export type KeyName = 'C' | 'D' | 'E' | 'F' | 'G' | 'A';

/** Root MIDI note per key, per §4. */
export const KEY_ROOTS: Readonly<Record<KeyName, number>> = {
  C: 60,
  D: 62,
  E: 64,
  F: 65,
  G: 67,
  A: 69,
} as const;

export const KEY_NAMES: readonly KeyName[] = Object.keys(KEY_ROOTS) as KeyName[];

/** Defaults per §4: D / pentatonic-major. */
export const DEFAULT_KEY: KeyName = 'D';
export const DEFAULT_SCALE: ScaleName = 'pentatonic-major';

/** Sharp note-name spelling, indexed by pitch class (0 = C). */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/**
 * Convert a MIDI note number to frequency in Hz.
 * A4 (MIDI 69) = 440 Hz; equal temperament.
 */
export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Pitch-class name (sharp spelling) for a MIDI note, e.g. 61 → "C#". */
export function noteName(midi: number): string {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return NOTE_NAMES[pc]!;
}

/** Octave number for a MIDI note. MIDI 60 = C4 (middle C); MIDI 0 = C-1. */
export function octaveOf(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 1;
}

/** Full note label, name + octave, e.g. 60 → "C4", 61 → "C#4", 21 → "A0". */
export function noteLabel(midi: number): string {
  return `${noteName(midi)}${octaveOf(midi)}`;
}

/** Look up a scale definition by name. */
export function getScale(name: ScaleName): ScaleDef {
  return SCALES[name];
}

/** Look up a key's root MIDI note by name. */
export function rootForKey(key: KeyName): number {
  return KEY_ROOTS[key];
}
