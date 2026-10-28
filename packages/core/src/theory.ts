/**
 * Music-theory primitives for Swara — scales, key roots, and MIDI helpers.
 *
 * Pure and deterministic. All constants are reproduced exactly from CLAUDE.md §4 and are the
 * single source of truth consumed by the sequence/arrangement/render layers.
 */

/** The selectable scales (a.k.a. "moods"): eight §4 Western moods, then seven ragas (ADR-0006). */
export type ScaleName =
  | 'pentatonic-major'
  | 'pentatonic-minor'
  | 'major'
  | 'minor'
  | 'dorian'
  | 'lydian'
  | 'hirajoshi'
  | 'blues'
  | RagaName;

/** Indian ragas as ascending swara sets (Carnatic Hamsadhwani included). */
export type RagaName =
  'bhupali' | 'yaman' | 'bhairav' | 'bhairavi' | 'kafi' | 'malkauns' | 'hamsadhwani';

export interface ScaleDef {
  readonly name: ScaleName;
  /** Semitone offsets from the key root. */
  readonly semitones: readonly number[];
  /** True for "minor-ish" moods — drives chord-set and harmony choices downstream. */
  readonly minor: boolean;
  /**
   * Ragas only: accompanied by a tanpura drone and tabla instead of chords and a drum kit.
   * `drone` is the tanpura's first string in semitones above Sa — Pa (7), or Ma (5) for ragas
   * that omit Pa.
   */
  readonly raga?: { readonly drone: number };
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
  bhupali: { name: 'bhupali', semitones: [0, 2, 4, 7, 9], minor: false, raga: { drone: 7 } },
  yaman: { name: 'yaman', semitones: [0, 2, 4, 6, 7, 9, 11], minor: false, raga: { drone: 7 } },
  bhairav: { name: 'bhairav', semitones: [0, 1, 4, 5, 7, 8, 11], minor: false, raga: { drone: 7 } },
  bhairavi: {
    name: 'bhairavi',
    semitones: [0, 1, 3, 5, 7, 8, 10],
    minor: true,
    raga: { drone: 7 },
  },
  kafi: { name: 'kafi', semitones: [0, 2, 3, 5, 7, 9, 10], minor: true, raga: { drone: 7 } },
  malkauns: { name: 'malkauns', semitones: [0, 3, 5, 8, 10], minor: true, raga: { drone: 5 } },
  hamsadhwani: {
    name: 'hamsadhwani',
    semitones: [0, 2, 4, 7, 11],
    minor: false,
    raga: { drone: 7 },
  },
} as const;

/** All scale names, in declaration order (useful for UI menus). */
export const SCALE_NAMES: readonly ScaleName[] = Object.keys(SCALES) as ScaleName[];

/** True when the scale is a raga (drone + tabla accompaniment). */
export function isRaga(name: ScaleName): name is RagaName {
  return SCALES[name].raga !== undefined;
}

/** All twelve keys, chromatic from C (sharps for C#/F#, flats for Eb/Ab/Bb, as commonly read). */
export type KeyName = 'C' | 'C#' | 'D' | 'Eb' | 'E' | 'F' | 'F#' | 'G' | 'Ab' | 'A' | 'Bb' | 'B';

/** Root MIDI note per key — §4's six keys plus the other six chromatic roots (ADR-0006). */
export const KEY_ROOTS: Readonly<Record<KeyName, number>> = {
  C: 60,
  'C#': 61,
  D: 62,
  Eb: 63,
  E: 64,
  F: 65,
  'F#': 66,
  G: 67,
  Ab: 68,
  A: 69,
  Bb: 70,
  B: 71,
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

/**
 * Sargam (Hindustani solfège) names by semitone above Sa. Komal (flat) swaras are lower-case and
 * tivra Ma carries a prime — the common romanized convention.
 */
const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Ma′', 'Pa', 'dha', 'Dha', 'ni', 'Ni'] as const;

/** Sargam name of a MIDI note relative to the key's Sa (`root`), without octave marks. */
export function sargamName(midi: number, root: number): string {
  const rel = (((Math.round(midi) - root) % 12) + 12) % 12;
  return SARGAM[rel]!;
}

/**
 * Sargam label with octave marks on the first letter: a combining dot below for each octave under
 * the middle (madhya) saptak, a dot above for each octave over it.
 */
export function sargamLabel(midi: number, root: number): string {
  const name = sargamName(midi, root);
  const octave = Math.floor((Math.round(midi) - root) / 12);
  if (octave === 0) return name;
  const mark = octave > 0 ? '\u0307' : '\u0323'; // combining dot above / below
  return name[0] + mark.repeat(Math.abs(octave)) + name.slice(1);
}

/** Letter index (C=0 … B=6) and sharp flag per pitch class, in sharp spelling. */
const PC_LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6] as const;
const PC_SHARP = [false, true, false, true, false, false, true, false, true, false, true, false];

/** Diatonic step of the treble staff's bottom line (E4) and top line (F5). */
export const TREBLE_BOTTOM_STEP = 30;
export const TREBLE_TOP_STEP = 38;

/**
 * Staff placement of a MIDI note in sharp spelling: its diatonic step (octave × 7 + letter, so
 * C4 = 28, E4 = 30) and whether it carries a sharp. Each step is one line-or-space on a staff.
 */
export function staffNote(midi: number): { step: number; sharp: boolean } {
  const m = Math.round(midi);
  const pc = ((m % 12) + 12) % 12;
  return { step: octaveOf(m) * 7 + PC_LETTER[pc]!, sharp: PC_SHARP[pc]! };
}

/** Look up a scale definition by name. */
export function getScale(name: ScaleName): ScaleDef {
  return SCALES[name];
}

/** Look up a key's root MIDI note by name. */
export function rootForKey(key: KeyName): number {
  return KEY_ROOTS[key];
}
