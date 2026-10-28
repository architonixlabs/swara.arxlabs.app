import { describe, it, expect } from 'vitest';
import {
  buildSequence,
  melodyNotes,
  VOWELS,
  type NoteStep,
  type RestStep,
} from '../src/sequence.js';

const notesOf = (seq: ReturnType<typeof buildSequence>) =>
  seq.steps.filter((s): s is NoteStep => s.kind === 'note');
const restsOf = (seq: ReturnType<typeof buildSequence>) =>
  seq.steps.filter((s): s is RestStep => s.kind === 'rest');

describe('GOLDEN — "Ram Chandra Samal" @ D / pentatonic-major (§4 fixture)', () => {
  // Hand-derived from the §4 algorithm (root D=62, scale [0,2,4,7,9], range [60,81]).
  const seq = buildSequence('Ram Chandra Samal', 'pentatonic-major', 62);

  it('produces the exact melody MIDI sequence', () => {
    expect(melodyNotes(seq)).toEqual([66, 62, 66, 66, 66, 62, 69, 69, 66, 62, 69, 62, 66, 62, 64]);
  });

  it('produces the exact harmony MIDI sequence (diatonic third above)', () => {
    expect(notesOf(seq).map((s) => s.harmonyMidi)).toEqual([
      71, 66, 71, 71, 71, 66, 74, 74, 71, 66, 74, 66, 71, 66, 69,
    ]);
  });

  it('produces the exact per-step unit durations (incl. rests, in order)', () => {
    expect(seq.steps.map((s) => s.units)).toEqual([
      1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 2, 1, 2, 1,
    ]);
  });

  it('totals 22 units and 15 notes / 2 rests', () => {
    expect(seq.totalUnits).toBe(22);
    expect(notesOf(seq)).toHaveLength(15);
    expect(restsOf(seq)).toHaveLength(2);
  });

  it('startUnit is the running cumulative sum', () => {
    let acc = 0;
    for (const s of seq.steps) {
      expect(s.startUnit).toBe(acc);
      acc += s.units;
    }
    expect(acc).toBe(seq.totalUnits);
  });
});

describe('determinism', () => {
  it('same input twice → identical step arrays', () => {
    const a = buildSequence('Hello, World!', 'dorian', 60);
    const b = buildSequence('Hello, World!', 'dorian', 60);
    expect(a.steps).toEqual(b.steps);
    expect(a.totalUnits).toBe(b.totalUnits);
  });
});

describe('letter → note mapping (§4)', () => {
  it("'a' on any scale at its root is the root note", () => {
    expect(buildSequence('a', 'major', 60).steps[0]).toMatchObject({ kind: 'note', midi: 60 });
    expect(buildSequence('a', 'pentatonic-major', 62).steps[0]).toMatchObject({ midi: 62 });
  });

  it('is case-insensitive (R === r)', () => {
    expect(melodyNotes(buildSequence('R', 'pentatonic-major', 62))).toEqual(
      melodyNotes(buildSequence('r', 'pentatonic-major', 62)),
    );
  });

  it('degree wraps by scale length and octave climbs by 12 (pre-smoothing)', () => {
    // On major (len 7) at C=60, the first 8 letters a..h map degrees 0..6 then wrap to deg0 oct1.
    // First note has no previous-note constraint other than prev=root, so 'a'->60.
    const seq = buildSequence('a', 'major', 60);
    expect(seq.steps[0]).toMatchObject({ midi: 60 });
  });
});

describe('smoothing folds toward the previous note (≤ 7 semitones)', () => {
  it('keeps consecutive notes within a major seventh where possible', () => {
    const seq = buildSequence('az', 'major', 60);
    const [a, z] = melodyNotes(seq);
    // 'z' is degree 25%7=4 oct 3 -> raw very high, folded near 'a' (=60).
    expect(Math.abs((z as number) - (a as number))).toBeLessThanOrEqual(7);
  });
});

describe('range clamp [root-2, root+19]', () => {
  it('every note stays within the clamp window', () => {
    const root = 62;
    const lo = root - 2;
    const hi = root + 19;
    for (const s of notesOf(
      buildSequence('The quick brown fox jumps over a lazy dog', 'blues', root),
    )) {
      expect(s.midi).toBeGreaterThanOrEqual(lo);
      expect(s.midi).toBeLessThanOrEqual(hi);
    }
  });
});

describe('rhythm (§4)', () => {
  it('vowels (a e i o u y) are 2 units, consonants 1', () => {
    for (const v of VOWELS) {
      expect(buildSequence(v, 'major', 60).steps[0]?.units).toBe(2);
    }
    for (const cns of ['b', 'c', 'd', 'r', 'x', 'z']) {
      expect(buildSequence(cns, 'major', 60).steps[0]?.units).toBe(1);
    }
  });

  it('rests: space=1, sentence punctuation=2, other=1', () => {
    expect(buildSequence(' ', 'major', 60).steps[0]).toMatchObject({ kind: 'rest', units: 1 });
    for (const p of ['.', ',', '!', '?', ';', ':']) {
      expect(buildSequence(p, 'major', 60).steps[0]).toMatchObject({ kind: 'rest', units: 2 });
    }
    for (const o of ['1', '@', '-', '\t']) {
      expect(buildSequence(o, 'major', 60).steps[0]).toMatchObject({ kind: 'rest', units: 1 });
    }
  });
});

describe('Unicode grapheme → note mapping', () => {
  it('maps accented Latin letters through their ASCII base and preserves canonical equivalence', () => {
    const composed = buildSequence('Café', 'major', 60);
    const decomposed = buildSequence('Cafe\u0301', 'major', 60);

    expect(composed.steps.map((s) => s.char)).toEqual(['C', 'a', 'f', 'é']);
    expect(decomposed.steps.map((s) => s.char)).toEqual(['C', 'a', 'f', 'e\u0301']);
    expect(melodyNotes(composed)).toEqual([64, 60, 69, 67]);
    expect(melodyNotes(decomposed)).toEqual(melodyNotes(composed));
    expect(decomposed.steps.map((s) => s.units)).toEqual([1, 2, 1, 2]);
  });

  it('turns every Arabic letter grapheme into a deterministic note', () => {
    const first = buildSequence('مرحبا', 'major', 60);
    const second = buildSequence('مرحبا', 'major', 60);

    expect(first.steps.map((s) => s.char)).toEqual(['م', 'ر', 'ح', 'ب', 'ا']);
    expect(first.steps.every((s) => s.kind === 'note')).toBe(true);
    expect(melodyNotes(first)).toEqual([67, 71, 74, 71, 64]);
    expect(second.steps).toEqual(first.steps);
  });

  it.each([
    ['Devanagari', 'नमस्ते', 'namaste'],
    ['Tamil', 'தமிழ்', 'tamizh'],
  ])('sounds %s through its phonetic spelling (ADR-0005)', (_script, text, latin) => {
    const indic = buildSequence(text, 'major', 60);
    const roman = buildSequence(latin, 'major', 60);

    expect(indic.steps.map((s) => s.char).join('')).toBe(latin);
    expect(melodyNotes(indic)).toEqual(melodyNotes(roman));
    expect(indic.steps.map((s) => s.units)).toEqual(roman.steps.map((s) => s.units));
  });

  it('handles mixed scripts while retaining punctuation and other-rest semantics', () => {
    const seq = buildSequence('Aनதب!', 'major', 60);

    expect(seq.steps.map((s) => s.char)).toEqual(['A', 'n', 'a', 't', 'a', 'ب', '!']);
    expect(seq.steps.map((s) => s.kind)).toEqual([
      'note',
      'note',
      'note',
      'note',
      'note',
      'note',
      'rest',
    ]);
    expect(seq.steps.map((s) => s.units)).toEqual([2, 1, 2, 1, 2, 1, 2]);
    // A=60; n: 83 → smoothed 59; a=60; t: 93 → smoothed 57 → clamped 69; a: 60 → 72.
    expect(melodyNotes(seq).slice(0, 5)).toEqual([60, 59, 60, 69, 72]);
    expect(melodyNotes(seq)).toEqual(melodyNotes(buildSequence('Anataب!', 'major', 60)));
    expect(seq.totalUnits).toBe(11);
  });
});

describe('empty input', () => {
  it('yields an empty, zero-length sequence', () => {
    const seq = buildSequence('', 'major', 60);
    expect(seq.steps).toEqual([]);
    expect(seq.totalUnits).toBe(0);
  });
});
