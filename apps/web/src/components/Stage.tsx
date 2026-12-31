/** The stage: the flower in its scene, with the letters lighting up underneath. */

import { romanizeIndic, sceneFor, SCENES, type Sequence } from '@swara/core';
import type { CSSProperties, ReactNode } from 'react';
import { useStore } from '../state/store.js';
import { richText, useT } from '../i18n/index.js';
import { Reading } from './Reading.js';
import { Ribbon } from './Ribbon.js';
import { SoundPortrait } from './SoundPortrait.js';

interface StageProps {
  sequence: Sequence;
  partner?: Sequence | undefined;
  position: () => number | null;
  /** The view for someone who opened a link, with its greeting written over the sky. */
  greeting?: ReactNode;
}

/** Long sentences use smaller letters, so the words take a few lines instead of half the screen. */
function letterSize(text: string): string {
  const { length } = Array.from(text);
  return length > 60 ? ' is-long' : length > 22 ? ' is-medium' : '';
}

export function Stage({ sequence, partner, position, greeting }: StageProps): React.JSX.Element {
  const text = useStore((s) => s.text);
  const scale = useStore((s) => s.scale);
  const instrument = useStore((s) => s.instrument);
  const occasion = useStore((s) => s.occasion);
  const message = useStore((s) => s.message);
  const from = useStore((s) => s.from);
  const currentStep = useStore((s) => s.currentStep);
  const currentPartnerStep = useStore((s) => s.currentPartnerStep);
  const t = useT();
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');
  const romanized = romanizeIndic(text);
  const phonetic = romanized !== text ? romanized.trim() : '';
  const received = greeting !== undefined;
  const wishing = occasion !== null;

  return (
    <section
      className={`stage${wishing ? ' is-wish' : ''}`}
      aria-label={t('stage.region')}
      style={{ '--ground': SCENES[sceneFor(occasion, scale, instrument)].base } as CSSProperties}
    >
      <SoundPortrait sequence={sequence} partner={partner} position={position}>
        {greeting}
        {/* What the other person will see. The words themselves are in the fields below. */}
        {!received && wishing && (
          <p className="stage-wish" aria-hidden="true">
            {message.trim() || t(`occasion.${occasion}`)}
          </p>
        )}
      </SoundPortrait>
      <div className={`stage-words${letterSize(text + (partner?.text ?? ''))}`}>
        {hasNotes ? (
          <>
            <Ribbon sequence={sequence} currentStep={currentStep} />
            {partner && (
              <Ribbon sequence={partner} currentStep={currentPartnerStep} variant="duet" />
            )}
            {!received && wishing && from.trim() && (
              <p className="stage-from" aria-hidden="true">
                {t('landing.from', { name: from.trim() })}
              </p>
            )}
          </>
        ) : (
          <p className="stage-sample">{t(wishing ? 'stage.wishSample' : 'stage.sample')}</p>
        )}
        {phonetic && (
          <p className="phonetic-hint" data-testid="phonetic-hint">
            {richText(t('phonetic.hint'), { spelling: <strong>“{phonetic}”</strong> })}
          </p>
        )}
      </div>
      {/* A wish says one thing. What the tune is like belongs to plain tunes and to duets. */}
      {hasNotes && (!wishing || partner) && (
        <Reading sequence={sequence} partner={partner} brief={received} />
      )}
    </section>
  );
}
