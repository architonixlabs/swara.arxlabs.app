/** Under the flower: the tune's shape, or how a duet fits, with the melody drawn as a small line. */

import { useEffect, useMemo, useRef } from 'react';
import type { Sequence } from '@swara/core';
import { useT } from '../i18n/index.js';
import { useStore } from '../state/store.js';
import { tell } from './tell.js';

const W = 56;
const H = 24;
const PAD = 4;
/** Dots stay readable up to this many notes; a longer tune is drawn as its line alone. */
const MAX_DOTS = 9;

/** The melody as points: left to right in time, higher notes higher up. */
function points(midis: readonly number[], lo: number, hi: number): Array<[number, number]> {
  const range = Math.max(1, hi - lo);
  const stepX = midis.length > 1 ? (W - 2 * PAD) / (midis.length - 1) : 0;
  return midis.map((m, i) => [
    Number((PAD + i * stepX).toFixed(1)),
    Number((H - PAD - ((m - lo) / range) * (H - 2 * PAD)).toFixed(1)),
  ]);
}

interface ReadingProps {
  sequence: Sequence;
  partner?: Sequence | undefined;
  /** For someone who opened a link: the plainest fact only, and nothing about choosing a sound. */
  brief?: boolean;
}

export function Reading({
  sequence,
  partner,
  brief = false,
}: ReadingProps): React.JSX.Element | null {
  const t = useT();
  const told = useMemo(() => tell(t, sequence, partner), [t, sequence, partner]);
  // Typing changes the reading at every letter, and saying each one would be noise. A new sound
  // changes it once, out of sight of whoever pressed the chip: say that.
  const announce = useStore((s) => s.announce);
  const last = useRef({ text: sequence.text, scale: sequence.scale });
  const title = told?.title;
  useEffect(() => {
    const before = last.current;
    last.current = { text: sequence.text, scale: sequence.scale };
    if (title && before.text === sequence.text && before.scale !== sequence.scale) {
      announce(`${t('reading.region')}: ${title}`);
    }
  }, [sequence.text, sequence.scale, title, announce, t]);
  if (!told) return null;
  const all = told.contours.flat();
  const lo = Math.min(...all);
  const hi = Math.max(...all);

  return (
    <div className="reading" role="group" aria-label={t('reading.region')} data-testid="reading">
      <p className="reading-title">
        {told.contours.length > 0 && (
          <svg className="reading-line" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            {told.contours.map((contour, i) => {
              const dots = points(contour, lo, hi);
              return (
                <g key={i} className={i === 1 ? 'is-duet' : undefined}>
                  <polyline points={dots.map((d) => d.join(',')).join(' ')} />
                  {dots.length <= MAX_DOTS &&
                    dots.map(([x, y], n) => <circle key={n} cx={x} cy={y} r={2.5} />)}
                </g>
              );
            })}
          </svg>
        )}
        {told.title}
      </p>
      <p className="reading-facts">
        {brief ? told.facts[0] : told.facts.join(' ')}
        {!brief && <span className="reading-note"> {t('reading.changes')}</span>}
      </p>
    </div>
  );
}
