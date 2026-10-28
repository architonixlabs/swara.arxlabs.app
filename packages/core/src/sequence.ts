/**
 * Text → note model — Swara's core mapping, exactly per CLAUDE.md §4.
 *
 * Pure and deterministic: identical (text, scale, root) always yields the identical step
 * sequence. Tempo and swing are deliberately NOT applied here — they are timing concerns owned
 * by the arrangement layer (LOOP 3) — so the sequence stays tempo-free and golden-stable.
 */

import { SCALES, type ScaleName } from './theory.js';
import { indicScriptOf, romanizeIndicWord } from './indic.js';

/** Letters treated as vowels for rhythm (note: `y` is a vowel here), per §4. */
export const VOWELS: ReadonlySet<string> = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

/** Punctuation that produces a 2-unit rest, per §4 (plus the Indic danda । and ॥, ADR-0005). */
export const LONG_REST_PUNCTUATION: ReadonlySet<string> = new Set([
  '.',
  ',',
  '!',
  '?',
  ';',
  ':',
  '।',
  '॥',
]);

/** Range clamp around the root, per §4: `[root - 2, root + 19]`. */
export const RANGE_LOW_OFFSET = -2;
export const RANGE_HIGH_OFFSET = 19;

/** Max smoothing interval before octave-folding toward the previous note, per §4. */
export const SMOOTHING_INTERVAL = 7;

const LETTER = /\p{Letter}/u;
const ASCII_WITH_MARKS = /^([a-z])\p{Mark}*$/u;
const GRAPHEME_SEGMENTER = new Intl.Segmenter('und', { granularity: 'grapheme' });

export interface NoteStep {
  readonly kind: 'note';
  /** The source grapheme (original case and combining marks preserved for display). */
  readonly char: string;
  /** Melody MIDI note after smoothing + range clamp. */
  readonly midi: number;
  /** Harmony MIDI note (diatonic third above); play at 0.5 gain when harmony is enabled. */
  readonly harmonyMidi: number;
  /** Duration in eighth-note units: 2 for a vowel, 1 for a consonant. */
  readonly units: number;
  /** Cumulative unit index at which this step starts. */
  readonly startUnit: number;
  /** Transliterated scripts only: the source syllable this step sounds (see {@link cluster}). */
  readonly source?: string;
  /** Transliterated scripts only: index of the source syllable; steps sharing it are one glyph. */
  readonly cluster?: number;
}

export interface RestStep {
  readonly kind: 'rest';
  readonly char: string;
  /** Duration in units: 1 for space/other, 2 for sentence punctuation. */
  readonly units: number;
  readonly startUnit: number;
  readonly source?: string;
  readonly cluster?: number;
}

export type Step = NoteStep | RestStep;

export interface Sequence {
  readonly text: string;
  readonly scale: ScaleName;
  readonly root: number;
  readonly steps: readonly Step[];
  /** Total length in units (sum of every step's units). */
  readonly totalUnits: number;
}

function isAsciiLetterCode(code: number): boolean {
  return code >= 97 && code <= 122; // 'a'..'z' (already lower-cased)
}

/** Stable FNV-1a hash over Unicode code points, reduced into the legacy a-z index space. */
function unicodeLetterIndex(grapheme: string): number {
  let hash = 0x811c9dc5;
  for (const char of grapheme.normalize('NFC').toLowerCase()) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % 26;
}

/**
 * Map a letter grapheme to the existing 0..25 letter space. ASCII keeps its exact legacy index;
 * canonically decomposable accented Latin letters inherit their base letter's note and rhythm.
 */
function letterIndex(grapheme: string): { index: number; rhythmLetter?: string } | null {
  const lower = grapheme.toLowerCase();
  if (lower.length === 1) {
    const code = lower.charCodeAt(0);
    if (isAsciiLetterCode(code)) return { index: code - 97, rhythmLetter: lower };
  }

  if (!LETTER.test(lower)) return null;

  const asciiBase = ASCII_WITH_MARKS.exec(lower.normalize('NFD'))?.[1];
  if (asciiBase) {
    return { index: asciiBase.charCodeAt(0) - 97, rhythmLetter: asciiBase };
  }
  return { index: unicodeLetterIndex(lower) };
}

function restUnits(lowerChar: string): number {
  if (lowerChar === ' ') return 1;
  if (LONG_REST_PUNCTUATION.has(lowerChar)) return 2;
  return 1;
}

/**
 * Build the deterministic note/rest model for `text` on `scale` rooted at MIDI `root`.
 *
 * ASCII `a-z` keeps its original mapping. Indic scripts are romanized phonetically (ADR-0005), so
 * `राम` plays exactly like `ram`. Other Unicode letter graphemes map deterministically into the
 * same 0..25 index space; non-letter graphemes remain rests. Each note is folded toward the
 * previous note (smoothing) then clamped to `[root-2, root+19]`.
 */
export function buildSequence(text: string, scale: ScaleName, root: number): Sequence {
  const semis = SCALES[scale].semitones;
  const len = semis.length;
  const lo = root + RANGE_LOW_OFFSET;
  const hi = root + RANGE_HIGH_OFFSET;

  let prev = root;
  let startUnit = 0;
  let cluster = 0;
  const steps: Step[] = [];

  const pushNote = (
    char: string,
    letter: { index: number; rhythmLetter?: string },
    group?: { source: string; cluster: number },
  ): void => {
    const i = letter.index;
    const deg = i % len;
    const oct = Math.floor(i / len);
    let midi = root + semis[deg]! + 12 * oct;

    // Smooth toward the previous note.
    while (midi - prev > SMOOTHING_INTERVAL) midi -= 12;
    while (prev - midi > SMOOTHING_INTERVAL) midi += 12;

    // Clamp into the playable range.
    while (midi < lo) midi += 12;
    while (midi > hi) midi -= 12;

    prev = midi;

    // Diatonic third above for the harmony voice.
    const hdeg = deg + 2;
    const hsemi = semis[hdeg % len]! + 12 * Math.floor(hdeg / len) - semis[deg]!;
    const harmonyMidi = midi + hsemi;

    const units = letter.rhythmLetter && VOWELS.has(letter.rhythmLetter) ? 2 : 1;
    steps.push({ kind: 'note', char, midi, harmonyMidi, units, startUnit, ...group });
    startUnit += units;
  };

  const pushRest = (char: string, units: number, group?: { source: string; cluster: number }) => {
    steps.push({ kind: 'rest', char, units, startUnit, ...group });
    startUnit += units;
  };

  const graphemes = Array.from(GRAPHEME_SEGMENTER.segment(text), (s) => s.segment);
  for (let g = 0; g < graphemes.length;) {
    const rawChar = graphemes[g]!;
    const script = indicScriptOf(rawChar);

    if (script) {
      // Gather the whole same-script word, then sound its phonetic spelling letter by letter.
      let word = '';
      while (g < graphemes.length && indicScriptOf(graphemes[g]!) === script)
        word += graphemes[g++];
      for (const syllable of romanizeIndicWord(word)) {
        const group = { source: syllable.source, cluster: cluster++ };
        if (syllable.roman === '') pushRest(syllable.source, 1, group);
        for (const latin of syllable.roman) {
          pushNote(latin, { index: latin.charCodeAt(0) - 97, rhythmLetter: latin }, group);
        }
      }
      continue;
    }

    g++;
    const letter = letterIndex(rawChar);
    if (letter) pushNote(rawChar, letter);
    else pushRest(rawChar, restUnits(rawChar.toLowerCase()));
  }

  return { text, scale, root, steps, totalUnits: startUnit };
}

/** Convenience: the melody MIDI notes only, in order (rests dropped). */
export function melodyNotes(seq: Sequence): number[] {
  return seq.steps.filter((s): s is NoteStep => s.kind === 'note').map((s) => s.midi);
}
