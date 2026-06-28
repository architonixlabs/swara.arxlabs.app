/** Character ribbon — shows the text with the currently-playing step highlighted. */

import type { Sequence } from '@swara/core';

interface RibbonProps {
  sequence: Sequence;
  currentStep: number | null;
}

export function Ribbon({ sequence, currentStep }: RibbonProps): React.JSX.Element {
  return (
    <p className="ribbon" aria-hidden="true">
      {sequence.steps.map((step, i) => {
        const active = i === currentStep;
        const isNote = step.kind === 'note';
        return (
          <span key={i} className={`glyph${active ? ' active' : ''}${isNote ? '' : ' rest'}`}>
            {step.char === ' ' ? ' ' : step.char}
          </span>
        );
      })}
    </p>
  );
}
