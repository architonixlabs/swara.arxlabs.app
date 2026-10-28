import { describe, it, expect } from 'vitest';
import {
  SCALES,
  SCALE_NAMES,
  KEY_ROOTS,
  KEY_NAMES,
  isRaga,
  sargamName,
  sargamLabel,
  staffNote,
  TREBLE_BOTTOM_STEP,
  TREBLE_TOP_STEP,
  type RagaName,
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

  it('exposes the eight §4 scales first, then the seven ragas, in declaration order', () => {
    expect(SCALE_NAMES).toEqual([
      'pentatonic-major',
      'pentatonic-minor',
      'major',
      'minor',
      'dorian',
      'lydian',
      'hirajoshi',
      'blues',
      'bhupali',
      'yaman',
      'bhairav',
      'bhairavi',
      'kafi',
      'malkauns',
      'hamsadhwani',
    ]);
  });

  it('minor-ish set is exactly the five §4 scales among the Western moods', () => {
    const minorish = SCALE_NAMES.filter((n) => !isRaga(n) && SCALES[n].minor);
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

describe('KEY_ROOTS (§4 + ADR-0006)', () => {
  it('keeps the six §4 roots exactly', () => {
    expect(KEY_ROOTS).toMatchObject({ C: 60, D: 62, E: 64, F: 65, G: 67, A: 69 });
  });

  it('covers all twelve chromatic roots from middle C, in order', () => {
    expect(KEY_NAMES).toEqual(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);
    expect(KEY_NAMES.map((k) => KEY_ROOTS[k])).toEqual([
      60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71,
    ]);
    expect(rootForKey('D')).toBe(62);
    expect(rootForKey('A')).toBe(69);
  });
});

describe('ragas (ADR-0006)', () => {
  const expected: Record<RagaName, { semitones: number[]; minor: boolean; drone: number }> = {
    bhupali: { semitones: [0, 2, 4, 7, 9], minor: false, drone: 7 },
    yaman: { semitones: [0, 2, 4, 6, 7, 9, 11], minor: false, drone: 7 },
    bhairav: { semitones: [0, 1, 4, 5, 7, 8, 11], minor: false, drone: 7 },
    bhairavi: { semitones: [0, 1, 3, 5, 7, 8, 10], minor: true, drone: 7 },
    kafi: { semitones: [0, 2, 3, 5, 7, 9, 10], minor: true, drone: 7 },
    malkauns: { semitones: [0, 3, 5, 8, 10], minor: true, drone: 5 },
    hamsadhwani: { semitones: [0, 2, 4, 7, 11], minor: false, drone: 7 },
  };

  for (const name of Object.keys(expected) as RagaName[]) {
    it(`${name}: exact swaras, minor flag and tanpura tuning`, () => {
      expect(isRaga(name)).toBe(true);
      expect(SCALES[name].semitones).toEqual(expected[name].semitones);
      expect(SCALES[name].minor).toBe(expected[name].minor);
      expect(SCALES[name].raga).toEqual({ drone: expected[name].drone });
    });
  }

  it('Western moods are not ragas', () => {
    expect(isRaga('major')).toBe(false);
    expect(SCALES.lydian.raga).toBeUndefined();
  });
});

describe('sargam', () => {
  it('names every semitone above Sa (komal lower-case, tivra Ma primed)', () => {
    const names = Array.from({ length: 12 }, (_, i) => sargamName(62 + i, 62));
    expect(names).toEqual([
      'Sa',
      're',
      'Re',
      'ga',
      'Ga',
      'Ma',
      'Ma′',
      'Pa',
      'dha',
      'Dha',
      'ni',
      'Ni',
    ]);
  });

  it('is relative to the key, not to C', () => {
    expect(sargamName(67, 67)).toBe('Sa'); // G as Sa
    expect(sargamName(62, 67)).toBe('Pa'); // D below G is Pa
  });

  it('marks the lower octave with a dot below and the upper octave with a dot above', () => {
    expect(sargamLabel(62, 62)).toBe('Sa');
    expect(sargamLabel(74, 62)).toBe('S\u0307a');
    expect(sargamLabel(61, 62)).toBe('N\u0323i'); // C# below D is Ni
    expect(sargamLabel(59, 62)).toBe('D\u0323ha'); // B below D is Dha
    expect(sargamLabel(86, 62)).toBe('S\u0307\u0307a');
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

describe('staffNote (treble staff placement, sharp spelling)', () => {
  it('places naturals by letter and octave', () => {
    expect(staffNote(60)).toEqual({ step: 28, sharp: false }); // C4: one ledger below the staff
    expect(staffNote(64)).toEqual({ step: TREBLE_BOTTOM_STEP, sharp: false }); // E4 bottom line
    expect(staffNote(71)).toEqual({ step: 34, sharp: false }); // B4 middle line
    expect(staffNote(77)).toEqual({ step: TREBLE_TOP_STEP, sharp: false }); // F5 top line
    expect(staffNote(72)).toEqual({ step: 35, sharp: false }); // C5
  });

  it('spells black keys as the sharp of the letter below', () => {
    expect(staffNote(61)).toEqual({ step: 28, sharp: true }); // C#4
    expect(staffNote(70)).toEqual({ step: 33, sharp: true }); // A#4
    expect(staffNote(66)).toEqual({ step: 31, sharp: true }); // F#4
  });
});
