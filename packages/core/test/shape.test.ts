import { describe, it, expect } from 'vitest';
import { readTune, TUNE_SHAPES, type TuneShape } from '../src/shape.js';
import { buildSequence } from '../src/sequence.js';
import type { Sequence, Step } from '../src/sequence.js';

/** A melody written out by hand: one unit per note, no rests. */
function tune(midis: readonly number[]): Sequence {
  const steps: Step[] = midis.map((midi, i) => ({
    kind: 'note',
    char: 'x',
    midi,
    harmonyMidi: midi + 4,
    units: 1,
    startUnit: i,
  }));
  return { text: 'x', scale: 'major', root: 62, steps, totalUnits: midis.length };
}

describe('tune shape', () => {
  // Each melody is worked out by hand against the rules in shape.ts, in their order.
  const cases: ReadonlyArray<[TuneShape, number[], number, number]> = [
    // Stays within 4 semitones.
    ['hoverer', [66, 62, 66], 0, 4],
    // Never steps down and ends 12 higher.
    ['climber', [62, 66, 69, 71, 74], 12, 12],
    // Never steps up and ends 7 lower.
    ['slider', [74, 71, 69, 67], -7, 7],
    // Top (81) is inside, 12 above the start and 7 above the end.
    ['hill', [69, 74, 81, 81, 71, 74], 5, 12],
    // Floor (60) is inside, 7 below the start and 9 below the end.
    ['valley', [67, 64, 60, 65, 69], 2, 9],
    // Turns at every note: up, down, up, down. No inner top or floor 4 clear of both ends.
    ['zigzag', [62, 67, 64, 67, 64], 2, 5],
    // Two of four moves are leaps of 5 or more; the top is the last note, so it is no hill.
    ['leaper', [66, 71, 78, 74, 81], 15, 15],
    // Mixed small moves, ends 4 higher: none of the rules above apply.
    ['walker', [62, 62, 64, 69, 66], 4, 7],
  ];

  for (const [shape, midis, net, span] of cases) {
    it(`reads ${midis.join(' ')} as a ${shape}`, () => {
      expect(readTune(tune(midis))).toEqual({
        shape,
        notes: midis.length,
        net,
        span,
        contour: midis,
      });
    });
  }

  it('covers every shape in the cases above', () => {
    expect(new Set(cases.map(([shape]) => shape))).toEqual(new Set(TUNE_SHAPES));
  });

  it('a late rise with one step back is still a climber', () => {
    // Not a pure rise (one step down), no inner top, one turn pair, one leap in four moves: net +7.
    expect(readTune(tune([60, 62, 61, 64, 67]))!.shape).toBe('climber');
  });

  it('gives no shape to fewer than three notes', () => {
    expect(readTune(tune([62, 66]))).toBeNull();
    expect(readTune(buildSequence('Om', 'pentatonic-major', 62))).toBeNull();
    expect(readTune(buildSequence('', 'pentatonic-major', 62))).toBeNull();
  });

  it('ignores rests and reads the same words the same way every time', () => {
    const a = readTune(buildSequence('Ram Chandra Samal', 'pentatonic-major', 62));
    const b = readTune(buildSequence('Ram Chandra Samal', 'pentatonic-major', 62));
    expect(a).toEqual(b);
    expect(a!.notes).toBe(15);
  });
});
