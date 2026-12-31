import { describe, it, expect } from 'vitest';
import {
  buildArrangement,
  buildGreeting,
  buildPortrait,
  buildSequence,
  canGreet,
  DEFAULT_SETTINGS,
  decodeShareHash,
  decodeTunePath,
  DEFAULT_SHARE,
  encodeShareHash,
  encodeTunePath,
  OCCASION_IDS,
  SCALE_NAMES,
  SCALES,
  type ArrangementSettings,
  type Score,
  type ToneEvent,
} from '../src/index.js';

const FESTIVAL: ArrangementSettings = {
  ...DEFAULT_SETTINGS,
  tempo: 126,
  instrument: 'marimba',
};
const priya = buildSequence('Priya', 'pentatonic-major', 67);
const melody = (s: Score): ToneEvent[] =>
  s.events.filter((e): e is ToneEvent => e.type === 'melody');
const sung = (s: Score): ToneEvent[] => melody(s).filter((e) => e.stepIndex !== undefined);

describe('buildGreeting', () => {
  it('says a short name four times, each time with exactly its own notes', () => {
    const score = buildGreeting(priya, FESTIVAL, 'newyear');
    const own = [67, 71, 74, 76, 79]; // G4 B4 D5 E5 G5: Priya alone, in G
    expect(priya.steps.map((s) => (s.kind === 'note' ? s.midi : null))).toEqual(own);
    expect(sung(score).map((e) => e.midi)).toEqual([...own, ...own, ...own, ...own]);
  });

  it('lasts eight and a half measures at a festive tempo', () => {
    // One opening, two of the name, two of the wish, two of the name, one tihai, half to land.
    const score = buildGreeting(priya, FESTIVAL, 'newyear');
    expect(score.durationSec).toBeCloseTo(8.5 * 8 * (60 / 126 / 2), 9);
    const bar = 8 * (60 / 126 / 2);
    expect(score.sections?.map((s) => [s.kind, Math.round(s.time / bar)])).toEqual([
      ['opening', 0],
      ['name', 1],
      ['wish', 3],
      ['celebration', 5],
      ['landing', 8],
    ]);
  });

  it('plays the New Year melody: Pa Pa Dha Sa, then down to Sa', () => {
    const score = buildGreeting(priya, FESTIVAL, 'newyear');
    const [from, to] = [score.sections![2]!.time, score.sections![3]!.time];
    const wish = melody(score).filter((e) => e.time >= from - 1e-9 && e.time < to - 1e-9);
    // In G: D5 D5 E5 G5 | E5 D5 B4 A4 B4 G4
    expect(wish.map((e) => e.midi)).toEqual([74, 74, 76, 79, 76, 74, 71, 69, 71, 67]);
    expect(wish.every((e) => e.stepIndex === undefined)).toBe(true);
  });

  it('gives New Year and Birthday different melodies', () => {
    const notes = (o: 'newyear' | 'birthday'): number[] =>
      melody(buildGreeting(priya, FESTIVAL, o)).map((e) => e.midi);
    expect(notes('newyear')).not.toEqual(notes('birthday'));
  });

  it('stays in the scale and on the home note for every occasion and mood', () => {
    for (const scale of SCALE_NAMES) {
      const name = buildSequence('Priya', scale, 62);
      for (const occasion of OCCASION_IDS) {
        const score = buildGreeting(name, FESTIVAL, occasion);
        const allowed = new Set(SCALES[scale].semitones.map((s) => s % 12));
        for (const e of melody(score)) {
          expect(allowed.has((((e.midi - 62) % 12) + 12) % 12), `${scale} ${occasion}`).toBe(true);
        }
        expect((melody(score).at(-1)!.midi - 62) % 12).toBe(0);
        const wishEnd = score.sections!.find((s) => s.kind === 'celebration')!.time;
        const last = melody(score)
          .filter((e) => e.time < wishEnd - 1e-9)
          .at(-1)!;
        expect(last.midi, `${scale} ${occasion} ends its wish on Sa`).toBe(62);
        expect(last.time + last.duration).toBeCloseTo(wishEnd, 9);
      }
    }
  });

  it('keeps between 10 and 27 seconds for ordinary names at every preset tempo', () => {
    for (const name of ['Om', 'Ram', 'Ananya', 'Ram Chandra Samal', 'Sharma family']) {
      for (const tempo of [66, 70, 76, 84, 92, 96, 104, 112, 126]) {
        const seq = buildSequence(name, 'pentatonic-major', 62);
        const { durationSec } = buildGreeting(seq, { ...FESTIVAL, tempo }, 'birthday');
        expect(durationSec, `${name} at ${tempo}`).toBeGreaterThan(10);
        expect(durationSec, `${name} at ${tempo}`).toBeLessThan(27);
      }
    }
  });

  it('leaves out the voices that are switched off', () => {
    const quiet = { ...FESTIVAL, chords: false, drums: false };
    const types = new Set(buildGreeting(priya, quiet, 'newyear').events.map((e) => e.type));
    expect(types).toEqual(new Set(['melody', 'harmony']));
  });

  it('is repeatable, and leaves long or silent text as the plain tune', () => {
    const again = buildGreeting(priya, FESTIVAL, 'diwali');
    expect(buildGreeting(priya, FESTIVAL, 'diwali')).toEqual(again);
    for (const text of ['', '2027', 'Happy birthday dear Riya, may the year be full of music']) {
      const seq = buildSequence(text, 'pentatonic-major', 62);
      expect(canGreet(seq)).toBe(false);
      expect(buildGreeting(seq, FESTIVAL, 'birthday')).toEqual(buildArrangement(seq, FESTIVAL));
    }
  });

  it('grows the same flower as the plain tune: one ring for each note of the name', () => {
    const plain = buildPortrait(buildArrangement(priya, FESTIVAL), priya);
    const greeting = buildPortrait(buildGreeting(priya, FESTIVAL, 'newyear'), priya);
    const shape = (p: typeof plain): unknown =>
      p.rings.map(({ petals, base, tip, color, glyph }) => ({ petals, base, tip, color, glyph }));
    expect(shape(greeting)).toEqual(shape(plain));
    expect(greeting.rings[0]!.again).toHaveLength(3);
    expect(plain.rings[0]!.again).toBeUndefined();
  });
});

describe('greeting links', () => {
  const state = {
    ...DEFAULT_SHARE,
    text: 'Priya',
    partnerText: '',
    occasion: 'newyear' as const,
    greeting: true as const,
  };
  it('travel in both link formats', () => {
    expect(encodeTunePath(state)).toBe('/t/Priya/~for=newyear,arr=1');
    expect(decodeTunePath(encodeTunePath(state))).toEqual(state);
    expect(decodeShareHash(encodeShareHash(state))).toEqual(state);
  });
  it('sent before greetings existed keep their plain tune', () => {
    expect(decodeTunePath('/t/Priya/~for=newyear')?.greeting).toBeUndefined();
    expect(decodeTunePath('/t/Priya/~for=newyear,arr=9')?.greeting).toBeUndefined();
  });
});
