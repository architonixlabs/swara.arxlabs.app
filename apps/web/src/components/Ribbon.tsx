/** Character ribbon — shows the text with the currently-playing step highlighted. */

import type { Sequence } from '@swara/core';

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
      {variant === 'duet' && <span className="ribbon-tag">🎤 </span>}
      {sequence.steps.map((step, i) => {
        const active = i === currentStep;
        const isNote = step.kind === 'note';
        return (
          <span key={i} className={`glyph${active ? ' active' : ''}${isNote ? '' : ' rest'}`}>
            {step.char === ' ' ? ' ' : step.char}
          </span>
        );
      })}
    </p>
  );
}
