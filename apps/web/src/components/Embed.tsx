/**
 * Embeddable player (`/embed/t/…`) — a compact, frameable view of one shared tune for wedding
 * sites, blogs and portfolios. It reads the tune from its own path, never rewrites the URL, and
 * links out to the full app. nginx permits framing for `/embed/` only (ADR-0009).
 */

import { useEffect, useMemo, useState } from 'react';
import { decodeTunePath, occasionTitle, findOccasion } from '@swara/core';
import {
  applyShareState,
  selectPartnerSequence,
  selectScore,
  selectSequence,
  useStore,
} from '../state/store.js';
import { LiveEngine } from '../audio/LiveEngine.js';
import { PianoRoll } from '../viz/PianoRoll.js';
import { Ribbon } from './Ribbon.js';

/** The full-app URL for the embedded tune (same path without the `/embed` prefix). */
function appUrl(): string {
  return `${window.location.origin}${window.location.pathname.replace(/^\/embed/, '')}`;
}

export function Embed(): React.JSX.Element {
  const [engine] = useState(() => new LiveEngine());
  const [tune] = useState(() => decodeTunePath(window.location.pathname));
  const state = useStore();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tune) applyShareState(tune);
    return () => void engine.dispose();
  }, [engine, tune]);

  const sequence = useMemo(
    () => selectSequence(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.text, state.scale, state.key],
  );
  const partner = useMemo(
    () => selectPartnerSequence(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.partnerText, state.scale, state.key],
  );

  if (!tune) {
    return (
      <main className="embed">
        <p>
          This tune link is incomplete. <a href="/">Make one on Swara ↗</a>
        </p>
      </main>
    );
  }

  const display = state.partnerText ? `${state.text} × ${state.partnerText}` : state.text;
  const toggle = async (): Promise<void> => {
    const s = useStore.getState();
    if (s.playing) {
      engine.stop();
      s.setPlaying(false);
      s.setCurrentStep(null);
      s.setCurrentPartnerStep(null);
      return;
    }
    setError(null);
    try {
      const started = await engine.play(selectScore(s), {
        onStep: s.setCurrentStep,
        onPartnerStep: s.setCurrentPartnerStep,
        onEnded: () => useStore.getState().setPlaying(false),
      });
      if (started) {
        s.setPlaying(true);
        void fetch('/api/play', { method: 'POST' }).catch(() => {});
      }
    } catch {
      setError('Audio could not start here. Open the tune on Swara instead.');
    }
  };

  return (
    <main className="embed">
      <header className="embed-head">
        <span className="embed-wordmark" aria-hidden="true">
          SWARA
        </span>
        <h1 className="embed-title">
          {state.occasion ? (
            <>
              <span aria-hidden="true">{findOccasion(state.occasion).emoji} </span>
              {occasionTitle(state.occasion, display)}
            </>
          ) : (
            display
          )}
        </h1>
        {state.message && <p className="embed-message">“{state.message}”</p>}
      </header>
      <Ribbon sequence={sequence} currentStep={state.currentStep} />
      <PianoRoll
        sequence={sequence}
        currentStep={state.currentStep}
        partner={partner}
        partnerStep={state.currentPartnerStep}
      />
      <div className="embed-actions">
        <button
          type="button"
          className={`btn play${state.playing ? ' is-playing' : ''}`}
          onClick={() => void toggle()}
        >
          <span className="play-icon" aria-hidden="true">
            {state.playing ? '■' : '▶'}
          </span>
          {state.playing ? 'Stop' : 'Play'}
        </button>
        <a className="btn ghost" href={appUrl()} target="_blank" rel="noopener">
          Make your own on Swara ↗
        </a>
      </div>
      {error && (
        <p className="playback-error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
