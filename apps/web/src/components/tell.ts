/** Words for a tune's shape and a duet's fit, shared by the stage and the message that is sent. */

import { duetFit, readTune, type DuetFit, type Sequence, type TuneReading } from '@swara/core';
import type { Translate } from '../i18n/index.js';

export interface Told {
  /** The big word: the tune's shape, or the duet's blend. */
  readonly title: string;
  /** The facts behind it, in sentences: the first is the plainest. */
  readonly facts: readonly string[];
  /** The melody lines to draw: one, or two for a duet. */
  readonly contours: ReadonlyArray<readonly number[]>;
  /** One line for the message that is sent. */
  readonly line: string;
}

function fact(t: Translate, reading: TuneReading): string {
  const steps = Math.abs(reading.net);
  const n = reading.notes;
  if (steps === 0) return t('reading.fact.same', { n });
  if (steps === 1) return t(reading.net > 0 ? 'reading.fact.up1' : 'reading.fact.down1', { n });
  return t(reading.net > 0 ? 'reading.fact.up' : 'reading.fact.down', { n, steps });
}

/** A climber or slider only "keeps" going one way when no step goes the other way. */
function describe(reading: TuneReading) {
  const c = reading.contour;
  const dips = c.some((v, i) => i > 0 && v < (c[i - 1] ?? v));
  const rises = c.some((v, i) => i > 0 && v > (c[i - 1] ?? v));
  if (reading.shape === 'climber' && dips) return 'shapeDesc.climberMostly' as const;
  if (reading.shape === 'slider' && rises) return 'shapeDesc.sliderMostly' as const;
  return `shapeDesc.${reading.shape}` as const;
}

function tellFit(
  t: Translate,
  fit: DuetFit,
  names: readonly [string, string],
  readings: readonly [TuneReading | null, TuneReading | null],
): Told {
  const [a, b] = names;
  const counts = { agree: fit.agree, shared: fit.shared };
  // A low count under a love song reads as a verdict on two people. The count is said only when
  // most beats blend; otherwise the words stay true and carry no number.
  const mostly = fit.agree * 5 >= fit.shared * 3;
  const facts = [mostly ? t('fit.counts', counts) : t(fit.agree === 0 ? 'fit.apart' : 'fit.mixed')];
  if (fit.meet === 1) facts.push(t('fit.meet1'));
  else if (fit.meet > 1) facts.push(t('fit.meet', { n: fit.meet }));
  const [ra, rb] = readings;
  if (ra && rb) {
    facts.push(
      t('fit.shapes', { a, b, shapeA: t(`shape.${ra.shape}`), shapeB: t(`shape.${rb.shape}`) }),
    );
  }
  const name = `${a} × ${b}`;
  const title = t(fit.band ? `fit.${fit.band}` : 'fit.short');
  return {
    title,
    facts,
    contours: [ra, rb].flatMap((r) => (r ? [r.contour] : [])),
    line: !mostly
      ? t('send.lineFitWord', { name, band: title })
      : fit.band
        ? t('send.lineFit', { name, band: title, ...counts })
        : t('send.lineFitPlain', { name, ...counts }),
  };
}

/** What Swara can truthfully say about this tune, or null when it is too short to say anything. */
export function tell(t: Translate, lead: Sequence, partner: Sequence | undefined): Told | null {
  const reading = readTune(lead);
  if (partner) {
    const fit = duetFit(lead, partner);
    if (fit) {
      return tellFit(t, fit, [lead.text.trim(), partner.text.trim()], [reading, readTune(partner)]);
    }
  }
  if (!reading || partner) return null;
  const name = lead.text.trim();
  const shape = t(`shape.${reading.shape}`);
  return {
    title: shape,
    facts: [t(describe(reading)), fact(t, reading)],
    contours: [reading.contour],
    line: t('send.lineShape', { name, shape }),
  };
}
