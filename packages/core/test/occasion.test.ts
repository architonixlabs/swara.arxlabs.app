import { describe, it, expect } from 'vitest';
import {
  OCCASIONS,
  OCCASION_IDS,
  isOccasionId,
  occasionTitle,
  occasionsFor,
} from '../src/occasion.js';

describe('occasions', () => {
  it('has unique ids, each with a {name} title', () => {
    expect(new Set(OCCASION_IDS).size).toBe(OCCASIONS.length);
    for (const o of OCCASIONS) expect(o.title).toContain('{name}');
  });

  it('fills the title template', () => {
    expect(occasionTitle('birthday', 'Priya')).toBe('A birthday song for Priya');
    expect(occasionTitle('eid', 'Amara')).toBe('An Eid song for Amara');
  });

  it('offers the everyday and festival occasions added in LOOP 27', () => {
    expect(occasionTitle('newyear', 'Priya')).toBe('A New Year song for Priya');
    expect(occasionTitle('goodmorning', 'Maa')).toBe('A good-morning song for Maa');
    expect(OCCASIONS).toHaveLength(22);
  });

  it('validates ids', () => {
    expect(isOccasionId('diwali')).toBe(true);
    expect(isOccasionId('graduation')).toBe(false);
    expect(isOccasionId(7)).toBe(false);
  });

  it('orders every occasion once, whatever the date', () => {
    for (const [month, day] of [
      [6, 15],
      [12, 26],
      [1, 1],
    ] as const) {
      const ids = occasionsFor(month, day).map((o) => o.id);
      expect([...ids].sort()).toEqual([...OCCASION_IDS].sort());
    }
  });

  it('leads with the occasion in season on fixed dates only', () => {
    const first = (month: number, day: number): string => occasionsFor(month, day)[0]!.id;
    expect(first(6, 15)).toBe('birthday');
    expect(first(12, 15)).toBe('christmas');
    // Both in season from 20 to 25 December: Christmas, then New Year.
    expect(
      occasionsFor(12, 22)
        .slice(0, 2)
        .map((o) => o.id),
    ).toEqual(['christmas', 'newyear']);
    expect(first(12, 26)).toBe('newyear');
    expect(first(1, 5)).toBe('newyear');
    expect(first(1, 6)).toBe('sankranti');
    expect(first(1, 16)).toBe('birthday');
    expect(first(2, 14)).toBe('love');
    expect(first(2, 15)).toBe('birthday');
  });
});
