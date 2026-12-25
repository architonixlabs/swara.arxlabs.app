/** Character ribbon — shows the text with the currently-playing step highlighted. */

import type { Sequence, Step } from '@swara/core';

interface RibbonProps {
  sequence: Sequence;
  currentStep: number | null;
  /** 'lead' (coral highlight) or 'duet' (violet highlight, to match the partner voice). */
  variant?: 'lead' | 'duet';
}

export function Ribbon({
  sequence,
  currentStep,
  variant = 'lead',
}: RibbonProps): React.JSX.Element {
  return (
    <p className={`ribbon${variant === 'duet' ? ' duet' : ''}`} aria-hidden="true">
      {variant === 'duet' && <span className="ribbon-tag">+ </span>}
      {wordsOf(glyphsOf(sequence.steps)).map((word) => (
        <span key={word[0]!.first} className="word">
          {word.map(({ text, first, last, isNote }) => {
            const active = currentStep !== null && currentStep >= first && currentStep <= last;
            return (
              <span
                key={first}
                className={`glyph${active ? ' active' : ''}${isNote ? '' : ' rest'}`}
              >
                {text === ' ' ? '\u00a0' : text}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}

/** Words stay in one piece when the line wraps; the space after a word belongs to it. */
function wordsOf(glyphs: readonly Glyph[]): Glyph[][] {
  const words: Glyph[][] = [];
  glyphs.forEach((glyph, i) => {
    if (i === 0 || glyphs[i - 1]!.text === ' ') words.push([]);
    words.at(-1)!.push(glyph);
  });
  return words;
}

interface Glyph {
  text: string;
  first: number;
  last: number;
  isNote: boolean;
}

/**
 * One glyph per written character: transliterated syllables (e.g. रा → r, a) collapse back into
 * the source glyph, which stays lit while any of its Latin letters plays.
 */
function glyphsOf(steps: readonly Step[]): Glyph[] {
  const out: Glyph[] = [];
  steps.forEach((step, i) => {
    const prev = out[out.length - 1];
    if (step.cluster !== undefined && prev && steps[prev.first]?.cluster === step.cluster) {
      prev.last = i;
      prev.isNote ||= step.kind === 'note';
      return;
    }
    out.push({ text: step.source ?? step.char, first: i, last: i, isNote: step.kind === 'note' });
  });
  return out;
}
