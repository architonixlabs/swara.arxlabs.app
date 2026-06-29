import { useEffect, useMemo, useRef, useState } from 'react';
import { decodeShareHash, decodeTunePath } from '@swara/core';
import { useStore, selectSequence, selectPartnerSequence, selectScore } from './state/store.js';
import { LiveEngine } from './audio/LiveEngine.js';
import { PianoRoll } from './viz/PianoRoll.js';
import { burst } from './viz/burst.js';
import { Controls } from './components/Controls.js';
import { ExportPanel } from './components/ExportPanel.js';
import { HowItWorks } from './components/HowItWorks.js';
import { Presets } from './components/Presets.js';
import { ShareBar } from './components/ShareBar.js';
import { Ribbon } from './components/Ribbon.js';
import { Toast } from './components/Toast.js';
import { useShareSync } from './hooks/useShareSync.js';
import { haptic } from './platform/index.js';
import './styles/app.css';

interface Counts {
  visits: number;
  plays: number;
}

/** Fire an anonymous counter beacon (no cookies/IDs); update the displayed totals from the reply. */
function beacon(path: string, set: (c: Counts) => void): void {
  void fetch(path, { method: 'POST' })
    .then((r) => (r.ok ? (r.json() as Promise<Counts>) : null))
    .then((c) => {
      if (c) set(c);
    })
    .catch(() => {
      /* stats are best-effort; never block the experience */
    });
}

export function App(): React.JSX.Element {
  const state = useStore();
  const [engine] = useState(() => new LiveEngine());
  useShareSync();

  // Arriving from a shared link → greet with a one-tap Play (autoplay-with-sound needs a gesture,
  // so we foreground Play rather than auto-starting). Read the URL once, before the share-sync
  // effect rewrites the query.
  const [showShareLanding, setShowShareLanding] = useState(() =>
    typeof window !== 'undefined'
      ? Boolean(decodeShareHash(window.location.href) ?? decodeTunePath(window.location.href))
      : false,
  );
  const landingPlayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (showShareLanding) landingPlayRef.current?.focus();
  }, [showShareLanding]);

  // Anonymous global tally (visits/plays) — count this visit once, show the running totals.
  const [counts, setCounts] = useState<Counts | null>(null);
  const countedVisit = useRef(false);
  useEffect(() => {
    if (countedVisit.current) return;
    countedVisit.current = true;
    beacon('/api/visit', setCounts);
  }, []);

  const sequence = useMemo(() => selectSequence(state), [state]);
  const partnerSeq = useMemo(() => selectPartnerSequence(state), [state]);
  const shareDisplay = state.partnerText.trim()
    ? `${state.text} × ${state.partnerText}`
    : state.text;

  useEffect(() => {
    return () => {
      void engine.dispose();
    };
  }, [engine]);

  const onPlay = async (btn?: HTMLButtonElement): Promise<void> => {
    if (state.playing) {
      engine.stop();
      state.setPlaying(false);
      state.setCurrentStep(null);
      state.setCurrentPartnerStep(null);
      return;
    }
    const score = selectScore(useStore.getState());
    if (score.events.length === 0) {
      state.showToast('Give me a name to play first! 🎤');
      return;
    }
    if (btn) {
      const r = btn.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2);
    }
    beacon('/api/play', setCounts);
    state.setPlaying(true);
    await engine.play(score, {
      loop: state.loop,
      onStep: (i) => {
        state.setCurrentStep(i);
        if (i !== null && state.haptics) haptic();
      },
      onPartnerStep: (i) => state.setCurrentPartnerStep(i),
      onEnded: () => {
        state.setPlaying(false);
        state.setCurrentStep(null);
        state.setCurrentPartnerStep(null);
      },
    });
  };

  // Restart cleanly if a setting changes mid-play (incl. adding/editing the duet partner).
  const settingsKey = `${state.text}|${state.partnerText}|${state.scale}|${state.key}|${state.instrument}|${state.tempo}|${state.swingPercent}|${state.chords}|${state.drums}|${state.harmony}|${state.structure}|${state.loop}`;
  useEffect(() => {
    if (!state.playing) return;
    let cancelled = false;
    void (async () => {
      engine.stop();
      const score = selectScore(useStore.getState());
      if (cancelled || score.events.length === 0) return;
      await engine.play(score, {
        loop: useStore.getState().loop,
        onStep: (i) => {
          const st = useStore.getState();
          st.setCurrentStep(i);
          if (i !== null && st.haptics) haptic();
        },
        onPartnerStep: (i) => useStore.getState().setCurrentPartnerStep(i),
        onEnded: () => {
          useStore.getState().setPlaying(false);
          useStore.getState().setCurrentStep(null);
          useStore.getState().setCurrentPartnerStep(null);
        },
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsKey]);

  const noteCount = sequence.steps.filter((s) => s.kind === 'note').length;

  return (
    <main className="app">
      {showShareLanding && state.text.trim() && (
        <div className="share-landing" role="region" aria-label="Shared tune">
          <div className="share-landing-copy">
            <p className="share-landing-title">
              🎶 <strong>{shareDisplay}</strong> was shared with you
            </p>
            <p className="share-landing-sub">Tap play to hear it become music.</p>
          </div>
          <div className="share-landing-actions">
            <button
              ref={landingPlayRef}
              type="button"
              className="btn play"
              onClick={(e) => {
                setShowShareLanding(false);
                void onPlay(e.currentTarget);
              }}
            >
              <span className="play-icon" aria-hidden="true">
                ▶
              </span>
              Play it
            </button>
            <button
              type="button"
              className="btn ghost"
              aria-label="Dismiss"
              onClick={() => setShowShareLanding(false)}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <header className="brand">
        <div className="brand-row">
          <h1 className="wordmark" aria-label="Swara">
            {'SWARA'.split('').map((c, i) => (
              <span key={i} style={{ animationDelay: `${i * 60}ms` }}>
                {c}
              </span>
            ))}
          </h1>
          <p className="tagline">a little music toy by Architonix Labs LLP</p>
        </div>
        <p className="thesis">
          Type your name and <em>hear it turn into music</em> 🎶 Every letter becomes a note, so
          your words play back as <span className="pop">a melody that's totally yours</span>.
        </p>
      </header>

      <span className="hairline" aria-hidden="true" />

      <section className="instrument" aria-label="Compose">
        <div className="input-row">
          <label htmlFor="text" className="visually-hidden">
            Name or sentence
          </label>
          <input
            id="text"
            type="text"
            className="text-input"
            placeholder="Type your name… or anything! ✍️"
            value={state.text}
            maxLength={120}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => state.setText(e.target.value)}
          />
          <button
            type="button"
            className={`btn play${state.playing ? ' is-playing' : ''}`}
            onClick={(e) => void onPlay(e.currentTarget)}
          >
            <span className="play-icon" aria-hidden="true">
              {state.playing ? '■' : '▶'}
            </span>
            {state.playing ? 'Stop' : 'Play'}
          </button>
        </div>

        <div className="duet-row">
          <label htmlFor="partner" className="visually-hidden">
            Duet partner
          </label>
          <input
            id="partner"
            type="text"
            className="text-input duet-input"
            placeholder="🎤 Add a friend's name for a duet… (optional)"
            value={state.partnerText}
            maxLength={120}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => state.setPartnerText(e.target.value)}
          />
        </div>

        <Ribbon sequence={sequence} currentStep={state.currentStep} />
        {partnerSeq && (
          <Ribbon sequence={partnerSeq} currentStep={state.currentPartnerStep} variant="duet" />
        )}
        <PianoRoll
          sequence={sequence}
          currentStep={state.currentStep}
          partner={partnerSeq}
          partnerStep={state.currentPartnerStep}
        />

        <div className="actions">
          <button type="button" className="btn ghost" onClick={() => state.surprise()}>
            ✨ Surprise me
          </button>
          <button type="button" className="btn ghost" onClick={() => state.randomName()}>
            🎲 Random name
          </button>
          <ShareBar />
          <span className="meta mono" aria-hidden="true">
            {noteCount} notes · {state.tempo} bpm
          </span>
        </div>
      </section>

      <HowItWorks />
      <Presets />
      <Controls />
      <ExportPanel />
      <Toast />

      <footer className="foot">
        <span className="mono">made to be played with · offline · no accounts · no cookies 💚</span>
        {counts && (
          <span className="mono foot-stats">
            🎵 {counts.plays.toLocaleString()} melodies played · {counts.visits.toLocaleString()}{' '}
            visitors
          </span>
        )}
      </footer>
    </main>
  );
}
