/** My tunes — the device-local library: reopen or forget a saved tune. */

import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { findOccasion } from '@swara/core';
import { applyShareState, useStore } from '../state/store.js';
import { useT } from '../i18n/index.js';
import { Icon } from './Icon.js';

interface MyTunesProps {
  /** A tune was opened: take the person to it. */
  onOpen: () => void;
  /** The last tune was removed, and the section with it: keep keyboard focus somewhere useful. */
  onEmpty: () => void;
}

export function MyTunes({ onOpen, onEmpty }: MyTunesProps): React.JSX.Element | null {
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

  const remove = (path: string, index: number): void => {
    flushSync(() => removeSaved(path));
    const rest = sectionRef.current?.querySelectorAll<HTMLButtonElement>('.my-tune-remove');
    if (rest?.length) rest[Math.min(index, rest.length - 1)]!.focus();
    else onEmpty();
  };

  return (
    <section
      ref={sectionRef}
      className="card my-tunes"
      id="my-tunes"
      aria-labelledby="my-tunes-title"
    >
      <h2 id="my-tunes-title" tabIndex={-1}>
        {t('mine.title')}
      </h2>
      <p className="hint">{t('mine.note')}</p>
      <ul>
        {library.map(({ path, state }, index) => {
          const name = state.partnerText ? `${state.text} × ${state.partnerText}` : state.text;
          const occasion = state.occasion ? findOccasion(state.occasion) : null;
          return (
            <li key={path}>
              <span className="my-tune-copy">
                <span className="my-tune-name">
                  {occasion && <span aria-hidden="true">{occasion.emoji} </span>}
                  {name}
                </span>
                <span className="hint">
                  {t('mine.meta', {
                    mood: t(`mood.${state.scale}`),
                    instrument: t(`instrument.${state.instrument}`),
                    bpm: state.tempo,
                  })}
                </span>
              </span>
              <button
                type="button"
                className="btn"
                aria-label={t('mine.openAria', { name })}
                onClick={() => {
                  applyShareState(state);
                  showToast(t('mine.opened', { name }));
                  onOpen();
                }}
              >
                {t('mine.open')}
              </button>
              <button
                type="button"
                className="btn icon-btn my-tune-remove"
                aria-label={t('mine.removeAria', { name })}
                onClick={() => remove(path, index)}
              >
                <Icon name="close" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
