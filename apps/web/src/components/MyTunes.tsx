/** My tunes — the device-local library: reopen or forget a saved tune. */

import { useEffect, useRef } from 'react';
import { findOccasion } from '@swara/core';
import { applyShareState, useStore } from '../state/store.js';

const MOOD_NAMES: Readonly<Record<string, string>> = {
  'pentatonic-major': 'pentatonic',
  'pentatonic-minor': 'minor pentatonic',
};

export function MyTunes(): React.JSX.Element | null {
  const library = useStore((s) => s.library);
  const removeSaved = useStore((s) => s.removeSaved);
  const showToast = useStore((s) => s.showToast);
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
      <h2 id="my-tunes-title">My tunes</h2>
      <p className="my-tunes-note">Saved on this device only.</p>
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
                {MOOD_NAMES[state.scale] ?? state.scale} · {state.instrument} · {state.tempo} bpm
              </span>
              <span className="my-tune-actions">
                <button
                  type="button"
                  className="btn ghost"
                  aria-label={`Open ${name}`}
                  onClick={() => {
                    applyShareState(state);
                    showToast(`Opened “${name}”`);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Open
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  aria-label={`Remove ${name}`}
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
