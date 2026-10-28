/** My tunes — the device-local library: reopen or forget a saved tune. */

import { useEffect, useRef } from 'react';
import { findOccasion } from '@swara/core';
import { applyShareState, useStore } from '../state/store.js';
import { useT } from '../i18n/index.js';

export function MyTunes(): React.JSX.Element | null {
  const library = useStore((s) => s.library);
  const removeSaved = useStore((s) => s.removeSaved);
  const showToast = useStore((s) => s.showToast);
  const t = useT();
  const sectionRef = useRef<HTMLElement>(null);
  const hasTunes = library.length > 0;

  // The "My tunes" app shortcut (/#my-tunes): the section only exists after render.
  useEffect(() => {
    if (hasTunes && window.location.hash === '#my-tunes') {
      sectionRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [hasTunes]);

  if (!hasTunes) return null;

  return (
    <section ref={sectionRef} className="my-tunes" id="my-tunes" aria-labelledby="my-tunes-title">
      <h2 id="my-tunes-title">{t('mine.title')}</h2>
      <p className="my-tunes-note">{t('mine.note')}</p>
      <ul>
        {library.map(({ path, state }) => {
          const name = state.partnerText ? `${state.text} × ${state.partnerText}` : state.text;
          const occasion = state.occasion ? findOccasion(state.occasion) : null;
          return (
            <li key={path}>
              <span className="my-tune-name">
                {occasion && <span aria-hidden="true">{occasion.emoji} </span>}
                {name}
              </span>
              <span className="mono my-tune-meta">
                {t(`mood.${state.scale}`)} · {t(`instrument.${state.instrument}`)} · {state.tempo}{' '}
                bpm
              </span>
              <span className="my-tune-actions">
                <button
                  type="button"
                  className="btn ghost"
                  aria-label={t('mine.openAria', { name })}
                  onClick={() => {
                    applyShareState(state);
                    showToast(t('mine.opened', { name }));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  {t('mine.open')}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  aria-label={t('mine.removeAria', { name })}
                  onClick={() => removeSaved(path)}
                >
                  ✕
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
