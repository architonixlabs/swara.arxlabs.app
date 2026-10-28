/** How it works — three steps that encode the actual algorithm (not decoration). */

import { useT } from '../i18n/index.js';

const STEPS = [
  { n: '01', id: 1, tag: 'a → b → c  ●─●─●' },
  { n: '02', id: 2, tag: 'a e i o u → long' },
  { n: '03', id: 3, tag: 'vibe + voices → song' },
] as const;

export function HowItWorks(): React.JSX.Element {
  const t = useT();
  return (
    <details className="how">
      <summary className="how-summary">
        <span>
          <span className="eyebrow">{t('how.eyebrow')}</span>
          <strong id="how-title" className="section-head">
            {t('how.title')}
          </strong>
        </span>
        <span className="how-summary-action" aria-hidden="true">
          {t('how.open')}
        </span>
      </summary>
      <div className="how-grid">
        {STEPS.map((s) => (
          <article className="how-step" key={s.n}>
            <span className="step-num" aria-hidden="true">
              {s.n}
            </span>
            <h3>{t(`how.${s.id}.title`)}</h3>
            <p>{t(`how.${s.id}.body`)}</p>
            <code className="mono-tag">{s.tag}</code>
          </article>
        ))}
      </div>
    </details>
  );
}
