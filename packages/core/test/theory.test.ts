import { describe, it, expect } from 'vitest';
import {
  SCALES,
  SCALE_NAMES,
  KEY_ROOTS,
  KEY_NAMES,
  DEFAULT_KEY,
  DEFAULT_SCALE,
  midiToFreq,
  noteName,
  octaveOf,
  noteLabel,
  getScale,
  rootForKey,
  type ScaleName,
} from '../src/theory.js';

describe('SCALES — semitone tables (§4, exact)', () => {
  const expected: Record<ScaleName, { semitones: number[]; minor: boolean }> = {
    'pentatonic-major': { semitones: [0, 2, 4, 7, 9], minor: false },
    'pentatonic-minor': { semitones: [0, 3, 5, 7, 10], minor: true },
    major: { semitones: [0, 2, 4, 5, 7, 9, 11], minor: false },
    minor: { semitones: [0, 2, 3, 5, 7, 8, 10], minor: true },
    dorian: { semitones: [0, 2, 3, 5, 7, 9, 10], minor: true },
    lydian: { semitones: [0, 2, 4, 6, 7, 9, 11], minor: false },
    hirajoshi: { semitones: [0, 2, 3, 7, 8], minor: true },
    blues: { semitones: [0, 3, 5, 6, 7, 10], minor: true },
  };

  for (const name of Object.keys(expected) as ScaleName[]) {
    it(`${name}: exact offsets + minor flag`, () => {
      expect(SCALES[name].semitones).toEqual(expected[name].semitones);
      expect(SCALES[name].minor).toBe(expected[name].minor);
      expect(SCALES[name].name).toBe(name);
    });
  }

  it('exposes all eight scales in declaration order', () => {
    expect(SCALE_NAMES).toEqual([
      'pentatonic-major',
      'pentatonic-minor',
      'major',
      'minor',
      'dorian',
      'lydian',
      'hirajoshi',
      'blues',
    ]);
  });

  it('minor-ish set is exactly the five §4 scales', () => {
    const minorish = SCALE_NAMES.filter((n) => SCALES[n].minor);
    expect(new Set(minorish)).toEqual(
      new Set(['pentatonic-minor', 'minor', 'dorian', 'hirajoshi', 'blues']),
    );
  });

  it('every scale starts on the root (offset 0) and is strictly ascending within an octave', () => {
    for (const n of SCALE_NAMES) {
      const s = SCALES[n].semitones;
      expect(s[0]).toBe(0);
      for (let i = 1; i < s.length; i++) {
        expect(s[i]!).toBeGreaterThan(s[i - 1]!);
        expect(s[i]!).toBeLessThan(12);
      }
    }
  });
});

describe('KEY_ROOTS (§4)', () => {
  it('maps keys to exact root MIDI', () => {
    expect(KEY_ROOTS).toEqual({ C: 60, D: 62, E: 64, F: 65, G: 67, A: 69 });
  });

  it('exposes key names and lookup helper', () => {
    expect(KEY_NAMES).toEqual(['C', 'D', 'E', 'F', 'G', 'A']);
    expect(rootForKey('D')).toBe(62);
    expect(rootForKey('A')).toBe(69);
  });
});

describe('defaults (§4)', () => {
  it('default key D / scale pentatonic-major', () => {
    expect(DEFAULT_KEY).toBe('D');
    expect(DEFAULT_SCALE).toBe('pentatonic-major');
    expect(getScale(DEFAULT_SCALE).semitones).toEqual([0, 2, 4, 7, 9]);
    expect(rootForKey(DEFAULT_KEY)).toBe(62);
  });
});

describe('midiToFreq — equal temperament, A4 = 440', () => {
  it('anchors A4/A5/A3', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 10);
    expect(midiToFreq(81)).toBeCloseTo(880, 10);
    expect(midiToFreq(57)).toBeCloseTo(220, 10);
  });

  it('middle C (MIDI 60) ≈ 261.6256 Hz', () => {
    expect(midiToFreq(60)).toBeCloseTo(261.6255653, 6);
  });

  it('one semitone is the twelfth root of two', () => {
    expect(midiToFreq(70) / midiToFreq(69)).toBeCloseTo(2 ** (1 / 12), 12);
  });

  it('is deterministic', () => {
    expect(midiToFreq(62)).toBe(midiToFreq(62));
  });
});

describe('noteName / octaveOf / noteLabel — boundaries', () => {
  it('names a chromatic octave with sharps', () => {
    const fromC4 = Array.from({ length: 12 }, (_, i) => noteName(60 + i));
    expect(fromC4).toEqual(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);
  });

  it('octave numbering (MIDI 60 = C4)', () => {
    expect(octaveOf(60)).toBe(4);
    expect(octaveOf(72)).toBe(5);
    expect(octaveOf(48)).toBe(3);
  });

  it('labels the canonical boundary notes', () => {
    expect(noteLabel(0)).toBe('C-1'); // lowest MIDI
    expect(noteLabel(21)).toBe('A0'); // lowest piano key
    expect(noteLabel(60)).toBe('C4'); // middle C
    expect(noteLabel(62)).toBe('D4'); // default key root
    expect(noteLabel(69)).toBe('A4'); // concert A
    expect(noteLabel(108)).toBe('C8'); // highest piano key
    expect(noteLabel(127)).toBe('G9'); // highest MIDI
  });

  it('wraps pitch classes correctly across octave seams', () => {
    expect(noteLabel(59)).toBe('B3');
    expect(noteLabel(61)).toBe('C#4');
    expect(noteLabel(71)).toBe('B4');
  });
});
