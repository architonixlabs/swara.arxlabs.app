import { describe, it, expect } from 'vitest';
import {
  buildArrangement,
  unitDuration,
  swingOffset,
  MAJOR_CHORDS,
  MINOR_CHORDS,
  HARMONY_GAIN,
  type ArrangementSettings,
  type ToneEvent,
  type DrumEvent,
} from '../src/arrangement.js';
import { buildSequence } from '../src/sequence.js';
import { midiToFreq } from '../src/theory.js';

const settings = (over: Partial<ArrangementSettings> = {}): ArrangementSettings => ({
  tempo: 120,
  swing: 0,
  instrument: 'pluck',
  chords: false,
  drums: false,
  harmony: false,
  structure: false, // legacy/flat by default; structure tests opt in
  ...over,
});

const drums = (s: ReturnType<typeof buildArrangement>) =>
  s.events.filter((e): e is DrumEvent => e.type === 'drum');

describe('timing helpers (§4)', () => {
  it('unit = 60 / tempo / 2', () => {
    expect(unitDuration(120)).toBeCloseTo(0.25, 12);
    expect(unitDuration(96)).toBeCloseTo(0.3125, 12);
  });

  it('swing delays odd unit indices only', () => {
    expect(swingOffset(0, 0.25, 0.36)).toBe(0);
    expect(swingOffset(2, 0.25, 0.36)).toBe(0);
    expect(swingOffset(1, 0.25, 0.36)).toBeCloseTo(0.09, 12);
    expect(swingOffset(3, 0.25, 0.36)).toBeCloseTo(0.09, 12);
  });
});

describe('melody events', () => {
  const seq = buildSequence('ab', 'major', 60); // a->60 (2u), b->62 (1u)
  const score = buildArrangement(seq, settings());

  it('one melody event per note, at unit-grid times', () => {
    const melody = score.events.filter((e) => e.type === 'melody') as ToneEvent[];
    expect(melody.map((e) => e.midi)).toEqual([60, 62]);
    expect(melody.map((e) => e.time)).toEqual([0, 0.5]);
    expect(melody.map((e) => e.duration)).toEqual([0.5, 0.25]);
    expect(melody[0]!.freq).toBeCloseTo(midiToFreq(60), 9);
    expect(melody[0]!.stepIndex).toBe(0);
  });

  it('harmony adds a 0.5-gain voice per note when enabled', () => {
    const withHarmony = buildArrangement(seq, settings({ harmony: true }));
    const harm = withHarmony.events.filter((e) => e.type === 'harmony') as ToneEvent[];
    expect(harm).toHaveLength(2);
    expect(harm.every((e) => e.gain === HARMONY_GAIN)).toBe(true);
  });

  it('swing offsets the note at the odd unit index', () => {
    const swung = buildArrangement(seq, settings({ swing: 0.36 }));
    const melody = swung.events.filter((e) => e.type === 'melody') as ToneEvent[];
    // 'a' at unit 0 (even) → no offset; 'b' at unit 2 (even) → no offset either.
    expect(melody.map((e) => e.time)).toEqual([0, 0.5]);
    // A note starting on an odd unit IS delayed:
    const odd = buildArrangement(buildSequence('xa', 'major', 60), settings({ swing: 0.36 }));
    // 'x'(1u) then 'a' starts at unit 1 (odd) → delayed by 0.36*0.25 = 0.09
    const m = odd.events.filter((e) => e.type === 'melody') as ToneEvent[];
    expect(m[1]!.time).toBeCloseTo(1 * 0.25 + 0.09, 12);
  });
});

describe('chords (§4)', () => {
  it('major-ish mood uses the I V vi IV set, voiced at root-12', () => {
    const seq = buildSequence('a', 'major', 60); // 1 unit → 1 measure
    const score = buildArrangement(seq, settings({ chords: true }));
    const chords = score.events.filter((e) => e.type === 'chord') as ToneEvent[];
    const padRoot = 60 - 12;
    expect(chords.map((e) => e.midi)).toEqual(MAJOR_CHORDS[0]!.map((o) => padRoot + o));
    expect(chords.every((e) => e.instrument === 'pad')).toBe(true);
  });

  it('minor-ish mood uses the i VI III VII set', () => {
    const seq = buildSequence('a', 'minor', 60);
    const score = buildArrangement(seq, settings({ chords: true }));
    const chords = score.events.filter((e) => e.type === 'chord') as ToneEvent[];
    expect(chords.map((e) => e.midi)).toEqual(MINOR_CHORDS[0]!.map((o) => 48 + o));
  });

  it('loops the 4-chord set across measures', () => {
    // 40 units → 5 measures → chord indices 0,1,2,3,0
    const longText = 'a'.repeat(40); // each 'a' = 2 units → 80 units → 10 measures
    const seq = buildSequence(longText, 'major', 60);
    const score = buildArrangement(seq, settings({ chords: true }));
    expect(score.measures).toBe(10);
    const firstOfEachMeasure = (score.events.filter((e) => e.type === 'chord') as ToneEvent[])
      .filter((e, i, arr) => arr.findIndex((x) => x.time === e.time) === i)
      .map((e) => e.midi - 48);
    expect(firstOfEachMeasure[0]).toBe(MAJOR_CHORDS[0]![0]);
    expect(firstOfEachMeasure[4]).toBe(MAJOR_CHORDS[0]![0]); // wraps after 4
  });
});

describe('drums (§4)', () => {
  it('per measure: kick 0&4, snare 2&6, hat every idx (accent on even)', () => {
    const seq = buildSequence('a', 'major', 60); // 1 measure
    const score = buildArrangement(seq, settings({ drums: true }));
    const d = drums(score);
    expect(d.filter((e) => e.drum === 'kick')).toHaveLength(2);
    expect(d.filter((e) => e.drum === 'snare')).toHaveLength(2);
    expect(d.filter((e) => e.drum === 'hat')).toHaveLength(8);
    const accents = d.filter((e) => e.drum === 'hat').map((e) => e.accent);
    expect(accents).toEqual([true, false, true, false, true, false, true, false]);
  });
});

describe('score shape & determinism', () => {
  it('events are time-ordered and durationSec covers whole measures', () => {
    const seq = buildSequence('Ram Chandra Samal', 'pentatonic-major', 62);
    const score = buildArrangement(seq, settings({ chords: true, drums: true, harmony: true }));
    for (let i = 1; i < score.events.length; i++) {
      expect(score.events[i]!.time).toBeGreaterThanOrEqual(score.events[i - 1]!.time);
    }
    expect(score.durationSec).toBeCloseTo(score.measures * 8 * score.unit, 12);
  });

  it('same inputs → identical scores', () => {
    const seq = buildSequence('hello world', 'dorian', 62);
    const a = buildArrangement(seq, settings({ chords: true, drums: true }));
    const b = buildArrangement(seq, settings({ chords: true, drums: true }));
    expect(a.events).toEqual(b.events);
  });

  it('empty sequence → no events, zero duration', () => {
    const score = buildArrangement(
      buildSequence('', 'major', 60),
      settings({ chords: true, drums: true }),
    );
    expect(score.events).toEqual([]);
    expect(score.measures).toBe(0);
    expect(score.durationSec).toBe(0);
  });
});

describe('song structure (intro → build → resolve)', () => {
  // 40 'a' → 80 units → 10 measures: enough room for the dynamic arc.
  const seq = buildSequence('a'.repeat(40), 'major', 60);

  it('appends a resolving tonic note (no step) + extends durationSec', () => {
    const score = buildArrangement(seq, settings({ structure: true }));
    const mel = score.events.filter((e): e is ToneEvent => e.type === 'melody');
    const resolve = mel.filter((e) => e.stepIndex === undefined);
    expect(resolve).toHaveLength(1);
    expect((resolve[0]!.midi - 60) % 12).toBe(0); // a tonic
    expect(score.durationSec).toBeGreaterThan(score.measures * 8 * score.unit);
  });

  it('flat (structure off) has no resolve note and covers whole measures exactly', () => {
    const score = buildArrangement(seq, settings({ structure: false }));
    const mel = score.events.filter((e): e is ToneEvent => e.type === 'melody');
    expect(mel.every((e) => e.stepIndex !== undefined)).toBe(true);
    expect(score.durationSec).toBeCloseTo(score.measures * 8 * score.unit, 12);
  });

  it('dynamic arc: real notes are quieter in the intro than later', () => {
    const score = buildArrangement(seq, settings({ structure: true }));
    const real = score.events
      .filter((e): e is ToneEvent => e.type === 'melody' && e.stepIndex !== undefined)
      .map((e) => e.gain);
    expect(Math.min(...real)).toBeCloseTo(0.6, 5); // INTRO_INTENSITY
    expect(Math.max(...real)).toBeGreaterThan(Math.min(...real));
  });

  it('intro drops the snare; outro thins to a single kick', () => {
    const score = buildArrangement(seq, settings({ structure: true, drums: true }));
    const d = drums(score);
    // 10 measures: intro+outro have no snare → 8 measures × 2 = 16; outro drops kick4 → 19 kicks.
    expect(d.filter((e) => e.drum === 'snare')).toHaveLength(16);
    expect(d.filter((e) => e.drum === 'kick')).toHaveLength(19);
    // Measure 0 (intro) has no snare.
    const m0 = d.filter((e) => e.time < 8 * score.unit && e.drum === 'snare');
    expect(m0).toHaveLength(0);
  });

  it('is deterministic with structure on', () => {
    const a = buildArrangement(seq, settings({ structure: true, chords: true, drums: true }));
    const b = buildArrangement(seq, settings({ structure: true, chords: true, drums: true }));
    expect(a.events).toEqual(b.events);
  });
});

describe('duet (second interweaving voice)', () => {
  const tones = (s: ReturnType<typeof buildArrangement>) =>
    s.events.filter((e): e is ToneEvent => e.type !== 'drum');

  it('adds voice-2 melody events from the partner, carrying their own step index', () => {
    const lead = buildSequence('ab', 'major', 60); // a,b
    const partner = buildSequence('cd', 'major', 60); // c,d
    const score = buildArrangement(lead, settings(), partner);
    const v2 = tones(score).filter((e) => e.voice === 2);
    expect(v2).toHaveLength(2);
    // Each partner note carries a stepIndex (into the partner sequence) for in-sync highlighting.
    expect(v2.map((e) => e.stepIndex)).toEqual([0, 1]);
    expect(v2.every((e) => e.gain <= 0.72 + 1e-9)).toBe(true);
    // The lead voice is untouched (no voice tag).
    expect(tones(score).filter((e) => e.type === 'melody' && e.voice === undefined)).toHaveLength(
      2,
    );
  });

  it('the song spans the longer of the two voices', () => {
    const short = buildSequence('a', 'major', 60); // 2 units → 1 measure
    const long = buildSequence('a'.repeat(20), 'major', 60); // 40 units → 5 measures
    const score = buildArrangement(short, settings({ structure: false }), long);
    expect(score.measures).toBe(5);
  });

  it('no partner → no voice-2 events', () => {
    const score = buildArrangement(buildSequence('ab', 'major', 60), settings());
    expect(tones(score).some((e) => e.voice === 2)).toBe(false);
  });
});

describe('raga accompaniment (ADR-0006)', () => {
  // "Ada Lovelace" = 18 units → 3 measures. Bhairav on D (Sa = 62); tempo 120 → unit 0.25 s.
  const raga = buildSequence('Ada Lovelace', 'bhairav', 62);
  const tanpura = (s: ReturnType<typeof buildArrangement>) =>
    s.events.filter((e): e is ToneEvent => e.type === 'chord');

  it('replaces the chord progression with the tanpura cycle Pa · Sa · Sa · low Sa', () => {
    const score = buildArrangement(raga, settings({ chords: true }));
    const t = tanpura(score);
    expect(t).toHaveLength(12); // 4 plucks × 3 measures
    expect(t.every((e) => e.instrument === 'tanpura')).toBe(true);
    // Measure 0: Pa below Sa (62 - 12 + 7 = 57), Sa (62), Sa (62), kharaj Sa (50).
    expect(t.slice(0, 4).map((e) => [e.time, e.midi])).toEqual([
      [0, 57],
      [0.5, 62],
      [1, 62],
      [1.5, 50],
    ]);
    expect(t[0]!.duration).toBeCloseTo(1, 12); // each string rings for 4 units
  });

  it('tunes the first string to Ma for a raga without Pa (Malkauns)', () => {
    const score = buildArrangement(
      buildSequence('Ada', 'malkauns', 62),
      settings({ chords: true }),
    );
    expect(tanpura(score)[0]!.midi).toBe(55); // 50 + 5
  });

  it('plays the Keherwa theka on tabla instead of the kit', () => {
    const score = buildArrangement(raga, settings({ drums: true }));
    const d = drums(score);
    expect(d.some((e) => e.drum === 'kick' || e.drum === 'snare' || e.drum === 'hat')).toBe(false);
    // Per measure: ge on 0,1,6 · na on 0,2,4,6,7 · ti on 3,5.
    expect(d.filter((e) => e.drum === 'ge')).toHaveLength(9);
    expect(d.filter((e) => e.drum === 'na')).toHaveLength(15);
    expect(d.filter((e) => e.drum === 'ti')).toHaveLength(6);
    // The dayan rings at Sa.
    const na = d.find((e) => e.drum === 'na')!;
    expect(na.freq).toBeCloseTo(midiToFreq(62), 12);
    expect(d.filter((e) => e.time === 0).map((e) => e.drum)).toEqual(['ge', 'na']); // dha on sam
  });

  it('shapes the theka with structure: sparse intro, thinned outro', () => {
    const d = drums(buildArrangement(raga, settings({ drums: true, structure: true })));
    // intro: ge only on sam (1) · middle: 3 · outro: dha on sam (1) → 5 ge.
    expect(d.filter((e) => e.drum === 'ge')).toHaveLength(5);
    // intro 5 + middle 5 + outro (sam + beat 4) 2 → 12 na; ti only outside the outro → 4.
    expect(d.filter((e) => e.drum === 'na')).toHaveLength(12);
    expect(d.filter((e) => e.drum === 'ti')).toHaveLength(4);
  });

  it('resolves on the tanpura (kharaj Sa + Sa), not a tonic chord', () => {
    const score = buildArrangement(raga, settings({ chords: true, structure: true }));
    const end = score.measures * 8 * score.unit;
    expect(
      tanpura(score)
        .filter((e) => e.time === end)
        .map((e) => e.midi),
    ).toEqual([50, 62]);
  });

  it('is deterministic', () => {
    const s = settings({ chords: true, drums: true, structure: true, harmony: true });
    expect(buildArrangement(raga, s)).toEqual(buildArrangement(raga, s));
  });
});
