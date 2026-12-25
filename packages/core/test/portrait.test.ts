import { describe, it, expect } from 'vitest';
import { buildSequence } from '../src/sequence.js';
import { buildArrangement, DEFAULT_SETTINGS } from '../src/arrangement.js';
import { buildPortrait, MAX_PORTRAIT_RINGS, type Portrait } from '../src/portrait.js';

function portraitOf(text: string, partnerText?: string): Portrait {
  const lead = buildSequence(text, 'pentatonic-major', 69);
  const partner = partnerText ? buildSequence(partnerText, 'pentatonic-major', 69) : undefined;
  return buildPortrait(buildArrangement(lead, DEFAULT_SETTINGS, partner), lead, partner);
}

describe('buildPortrait', () => {
  it('grows one ring per letter, from the centre outwards, in time with the tune', () => {
    const { rings, bloomSec } = portraitOf('Priya');
    expect(rings.map((r) => r.glyph)).toEqual(['P', 'r', 'i', 'y', 'a']);
    for (let i = 1; i < rings.length; i++) {
      expect(rings[i]!.tip).toBeGreaterThan(rings[i - 1]!.tip);
      expect(rings[i]!.time).toBeGreaterThan(rings[i - 1]!.time);
    }
    expect(rings.at(-1)!.tip).toBeCloseTo(0.94, 10);
    expect(bloomSec).toBeGreaterThan(rings.at(-1)!.time);
  });

  it('is repeatable, and differs between texts', () => {
    expect(portraitOf('Priya')).toEqual(portraitOf('Priya'));
    const shapes = ['Priya', 'Pryia', 'Rahul', 'Priya!', 'Amit'].map((t) =>
      JSON.stringify(portraitOf(t)),
    );
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it('matches the golden model for a known name', () => {
    const { fold, rings } = portraitOf('Ram');
    expect({
      fold,
      rings: rings.map((r) => [r.petals, r.long, r.shape, r.color, r.inner, r.tip.toFixed(4)]),
    }).toMatchInlineSnapshot(`
      {
        "fold": 6,
        "rings": [
          [
            6,
            false,
            2,
            4,
            4,
            "0.4374",
          ],
          [
            12,
            true,
            1,
            0,
            3,
            "0.7845",
          ],
          [
            12,
            false,
            1,
            4,
            1,
            "0.9400",
          ],
        ],
      }
    `);
  });

  it('shares one flower between both names of a duet', () => {
    const { rings } = portraitOf('Ada', 'Bo');
    expect(rings.map((r) => r.glyph).sort()).toEqual(['A', 'B', 'a', 'd', 'o']);
    expect(rings.map((r) => r.time)).toEqual(rings.map((r) => r.time).sort((a, b) => a - b));
  });

  it('samples long texts across the whole tune', () => {
    const text = 'the quick brown fox jumps over the lazy dog and keeps on running all night long';
    const { rings, bloomSec } = portraitOf(text);
    expect(rings).toHaveLength(MAX_PORTRAIT_RINGS);
    expect(bloomSec).toBeGreaterThan(portraitOf(text.slice(0, 60)).bloomSec);
    for (const r of rings) expect(r.base).toBeLessThan(r.tip);
  });

  it('shows source syllables for Indic scripts', () => {
    expect(portraitOf('राम').rings[0]!.glyph).toBe('रा');
  });

  it('is empty when nothing is sung', () => {
    expect(portraitOf(' . ')).toMatchObject({ rings: [], bloomSec: 0 });
  });
});
