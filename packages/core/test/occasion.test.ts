import { describe, it, expect } from 'vitest';
import { OCCASIONS, OCCASION_IDS, isOccasionId, occasionTitle } from '../src/occasion.js';

describe('occasions', () => {
  it('has unique ids, each with a {name} title', () => {
    expect(new Set(OCCASION_IDS).size).toBe(OCCASIONS.length);
    for (const o of OCCASIONS) expect(o.title).toContain('{name}');
  });

  it('fills the title template', () => {
    expect(occasionTitle('birthday', 'Priya')).toBe('A birthday song for Priya');
    expect(occasionTitle('eid', 'Amara')).toBe('An Eid song for Amara');
  });

  it('validates ids', () => {
    expect(isOccasionId('diwali')).toBe(true);
    expect(isOccasionId('graduation')).toBe(false);
    expect(isOccasionId(7)).toBe(false);
  });
});
