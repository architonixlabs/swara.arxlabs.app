import { describe, it, expect } from 'vitest';
import { duetFit } from '../src/fit.js';
import { buildSequence } from '../src/sequence.js';
import type { Sequence, Step } from '../src/sequence.js';

/** A voice written out by hand as [midi or null for a rest, units]. */
function voice(parts: ReadonlyArray<readonly [number | null, number]>): Sequence {
  const steps: Step[] = [];
  let startUnit = 0;
  for (const [midi, units] of parts) {
    steps.push(
      midi === null
        ? { kind: 'rest', char: ' ', units, startUnit }
        : { kind: 'note', char: 'x', midi, harmonyMidi: midi + 4, units, startUnit },
    );
    startUnit += units;
  }
  return { text: 'x', scale: 'major', root: 62, steps, totalUnits: startUnit };
}

describe('duet fit', () => {
  it('counts the beats where both sing, those that agree and those that meet', () => {
    // Units:      0   1   2   3   4   5   6   7
    // Lead:       62  62  66  69  69  -   71  74
    // Partner:    62  64  64  64  -   66  66  62
    // Interval:   0   2   2   5   .   .   5   0 (12 mod 12)
    const lead = voice([
      [62, 2],
      [66, 1],
      [69, 2],
      [null, 1],
      [71, 1],
      [74, 1],
    ]);
    const partner = voice([
      [62, 1],
      [64, 3],
      [null, 1],
      [66, 2],
      [62, 1],
    ]);
    expect(duetFit(lead, partner)).toEqual({ shared: 6, agree: 4, meet: 2, band: 'sweet' });
  });

  it('is the same whichever name comes first', () => {
    const a = buildSequence('Priya', 'pentatonic-major', 62);
    const b = buildSequence('Ram', 'pentatonic-major', 62);
    expect(duetFit(a, b)).toEqual(duetFit(b, a));
  });

  it('a name with itself agrees and meets on every beat', () => {
    const a = buildSequence('Ananya', 'pentatonic-major', 62);
    const fit = duetFit(a, a)!;
    expect(fit.agree).toBe(fit.shared);
    expect(fit.meet).toBe(fit.shared);
    expect(fit.band).toBe('smooth');
  });

  it('puts no word on fewer than six shared beats', () => {
    // Five shared beats, all a fifth apart.
    const fit = duetFit(voice([[62, 5]]), voice([[69, 5]]));
    expect(fit).toEqual({ shared: 5, agree: 5, meet: 0, band: null });
  });

  it('names the three blends by the share of agreeing beats', () => {
    // 6 of 6 agree (fifths): smooth. 5 of 6 is 83%: sweet. 3 of 6 is 50%: bold.
    expect(duetFit(voice([[62, 6]]), voice([[69, 6]]))!.band).toBe('smooth');
    expect(
      duetFit(
        voice([[62, 6]]),
        voice([
          [69, 5],
          [63, 1],
        ]),
      )!.band,
    ).toBe('sweet');
    expect(
      duetFit(
        voice([[62, 6]]),
        voice([
          [69, 3],
          [63, 3],
        ]),
      )!.band,
    ).toBe('bold');
  });

  it('is null when the two never sound together', () => {
    expect(
      duetFit(
        voice([[62, 2]]),
        voice([
          [null, 2],
          [64, 2],
        ]),
      ),
    ).toBeNull();
    expect(duetFit(buildSequence('Ram', 'major', 62), buildSequence('', 'major', 62))).toBeNull();
  });
});
