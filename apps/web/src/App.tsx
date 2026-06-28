import { useEffect, useMemo, useState } from 'react';
import { useStore, selectSequence, selectScore } from './state/store.js';
import { LiveEngine } from './audio/LiveEngine.js';
import { PianoRoll } from './viz/PianoRoll.js';
import { Controls } from './components/Controls.js';
import { ExportPanel } from './components/ExportPanel.js';
import { ShareBar } from './components/ShareBar.js';
import { Ribbon } from './components/Ribbon.js';
import { Toast } from './components/Toast.js';
import { useShareSync } from './hooks/useShareSync.js';
import './styles/app.css';

export function App(): React.JSX.Element {
  const state = useStore();
  const [engine] = useState(() => new LiveEngine());
  useShareSync();

  const sequence = useMemo(() => selectSequence(state), [state]);

  useEffect(() => {
    return () => {
      void engine.dispose();
    };
  }, [engine]);

  const onPlay = async (): Promise<void> => {
    if (state.playing) {
      engine.stop();
      state.setPlaying(false);
      state.setCurrentStep(null);
      return;
    }
    const score = selectScore(useStore.getState());
    if (score.events.length === 0) {
      state.showToast('Type a name or sentence first.');
      return;
    }
    state.setPlaying(true);
    await engine.play(score, {
      loop: state.loop,
      onStep: (i) => state.setCurrentStep(i),
      onEnded: () => {
        state.setPlaying(false);
        state.setCurrentStep(null);
      },
    });
  };

  // Restart cleanly if a setting changes mid-play.
  const settingsKey = `${state.text}|${state.scale}|${state.key}|${state.instrument}|${state.tempo}|${state.swingPercent}|${state.chords}|${state.drums}|${state.harmony}|${state.loop}`;
  useEffect(() => {
    if (!state.playing) return;
    let cancelled = false;
    void (async () => {
      engine.stop();
      const score = selectScore(useStore.getState());
      if (cancelled || score.events.length === 0) return;
      await engine.play(score, {
        loop: useStore.getState().loop,
        onStep: (i) => useStore.getState().setCurrentStep(i),
        onEnded: () => {
          useStore.getState().setPlaying(false);
          useStore.getState().setCurrentStep(null);
        },
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsKey]);

  return (
    <main className="app">
      <header className="brand">
        <h1>Swara</h1>
        <p className="tagline">Architonix Labs — Architecting Intelligent Systems</p>
      </header>

      <section className="input-row">
        <label htmlFor="text" className="visually-hidden">
          Name or sentence
        </label>
        <input
          id="text"
          type="text"
          className="text-input"
          placeholder="Type a name or a sentence…"
          value={state.text}
          maxLength={120}
          onChange={(e) => state.setText(e.target.value)}
        />
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => void onPlay()}>
            {state.playing ? 'Stop' : 'Play'}
          </button>
          <button type="button" className="btn" onClick={() => state.surprise()}>
            Surprise
          </button>
          <button type="button" className="btn" onClick={() => state.randomName()}>
            Random name
          </button>
          <ShareBar />
        </div>
      </section>

      <Ribbon sequence={sequence} currentStep={state.currentStep} />
      <PianoRoll sequence={sequence} currentStep={state.currentStep} />
      <Controls />
      <ExportPanel />
      <Toast />

      <footer className="foot">
        <span>Local-first · offline · no telemetry</span>
      </footer>
    </main>
  );
}
