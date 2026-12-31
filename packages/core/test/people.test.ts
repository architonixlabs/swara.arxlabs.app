import { describe, it, expect } from 'vitest';
import {
  buildArrangement,
  buildGreeting,
  buildSequence,
  daysUntil,
  DEFAULT_SETTINGS,
  DUCK_LEVEL,
  isYearlyDate,
  mixVoice,
  tidyVoice,
  voiceStart,
} from '../src/index.js';

describe('daysUntil', () => {
  const newYear = { year: 2027, month: 1, day: 1 };
  it('counts to today, tomorrow and yesterday', () => {
    expect(daysUntil(1, 1, newYear)).toBe(0);
    expect(daysUntil(1, 2, newYear)).toBe(1);
    expect(daysUntil(12, 31, newYear)).toBe(364);
  });
  it('crosses the end of the year', () => {
    expect(daysUntil(1, 2, { year: 2026, month: 12, day: 29 })).toBe(4);
  });
  it('keeps a 29 February birthday on the 28th in other years', () => {
    expect(daysUntil(2, 29, { year: 2027, month: 2, day: 27 })).toBe(1);
    expect(daysUntil(2, 29, { year: 2028, month: 2, day: 27 })).toBe(2);
  });
  it('knows which dates exist', () => {
    expect(isYearlyDate(2, 29)).toBe(true);
    expect(isYearlyDate(2, 30)).toBe(false);
    expect(isYearlyDate(4, 31)).toBe(false);
    expect(isYearlyDate(13, 1)).toBe(false);
    expect(isYearlyDate(1, 1.5)).toBe(false);
  });
});

describe('a voice over the tune', () => {
  const rate = 1000;
  const speech = (sec: number, level: number): Float32Array =>
    Float32Array.from({ length: sec * rate }, (_, i) => (i % 2 ? level : -level));

  it('is trimmed of silence and brought to one level', () => {
    const raw = new Float32Array(3000);
    raw.set(speech(1, 0.1), 1000);
    const tidy = tidyVoice(raw, rate)!;
    expect(tidy.length).toBe(1000 + 2 * 120);
    expect(Math.max(...tidy)).toBeCloseTo(0.66, 5);
    expect(tidy[0]).toBeCloseTo(0, 10);
  });

  it('is nothing at all when nobody spoke', () => {
    expect(tidyVoice(speech(1, 0.004), rate)).toBeNull();
    expect(tidyVoice(new Float32Array(0), rate)).toBeNull();
  });

  it('turns the music down only while it speaks, and never clips', () => {
    const music = [new Float32Array(4000).fill(0.9), new Float32Array(4000).fill(0.9)];
    const silent = new Float32Array(1000);
    const [left] = mixVoice(music, silent, 1.5, rate);
    expect(left![1000]).toBeCloseTo(0.9, 5);
    expect(left![2000]).toBeCloseTo(0.9 * DUCK_LEVEL, 5);
    expect(left![3500]).toBeCloseTo(0.9, 5);
    const loud = mixVoice(music, speech(1, 0.66), 1.5, rate)[1]!;
    expect(Math.max(...loud.map(Math.abs))).toBeLessThanOrEqual(0.991);
  });

  it('makes the sound longer when the voice runs past the music', () => {
    expect(mixVoice([new Float32Array(1000)], speech(2, 0.5), 0.5, rate)[0]).toHaveLength(2500);
  });

  it('enters with the wish, or after a tune that has none', () => {
    const lead = buildSequence('Priya', 'pentatonic-major', 62);
    const greeting = buildGreeting(lead, DEFAULT_SETTINGS, 'newyear');
    expect(voiceStart(greeting)).toBe(greeting.sections!.find((s) => s.kind === 'wish')!.time);
    const plain = buildArrangement(lead, DEFAULT_SETTINGS);
    expect(voiceStart(plain)).toBe(plain.durationSec);
  });
});
