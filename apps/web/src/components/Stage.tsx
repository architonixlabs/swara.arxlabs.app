/** The stage: the flower with the letters lighting up underneath, on the flower's own ground. */

import { romanizeIndic, type Sequence } from '@swara/core';
import { useStore } from '../state/store.js';
import { flowerPalette } from '../viz/portrait.js';
import { richText, useT } from '../i18n/index.js';
import { Reading } from './Reading.js';
import { Ribbon } from './Ribbon.js';
import { SoundPortrait } from './SoundPortrait.js';

interface StageProps {
  sequence: Sequence;
  partner?: Sequence | undefined;
  position: () => number | null;
  /** The view for someone who opened a link. */
  brief?: boolean;
}

/** Long sentences use smaller letters, so the words take a few lines instead of half the screen. */
function letterSize(text: string): string {
  const { length } = Array.from(text);
  return length > 60 ? ' is-long' : length > 22 ? ' is-medium' : '';
}

export function Stage({ sequence, partner, position, brief }: StageProps): React.JSX.Element {
  const text = useStore((s) => s.text);
  const scale = useStore((s) => s.scale);
  const instrument = useStore((s) => s.instrument);
  const currentStep = useStore((s) => s.currentStep);
  const currentPartnerStep = useStore((s) => s.currentPartnerStep);
  const t = useT();
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');
  const romanized = romanizeIndic(text);
  const phonetic = romanized !== text ? romanized.trim() : '';

  return (
    <section
      className="stage"
      aria-label={t('stage.region')}
      style={{ background: flowerPalette(scale, instrument).ground }}
    >
      <SoundPortrait sequence={sequence} partner={partner} position={position} />
      <div className={`stage-words${letterSize(text + (partner?.text ?? ''))}`}>
        {hasNotes ? (
          <>
            <Ribbon sequence={sequence} currentStep={currentStep} />
            {partner && (
              <Ribbon sequence={partner} currentStep={currentPartnerStep} variant="duet" />
            )}
          </>
        ) : (
          <p className="stage-sample">{t('stage.sample')}</p>
        )}
        {phonetic && (
          <p className="phonetic-hint" data-testid="phonetic-hint">
            {richText(t('phonetic.hint'), { spelling: <strong>“{phonetic}”</strong> })}
          </p>
        )}
      </div>
      {hasNotes && <Reading sequence={sequence} partner={partner} brief={brief ?? false} />}
    </section>
  );
}
