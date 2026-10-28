import { useEffect, useMemo, useRef, useState } from 'react';
import {
  decodeShareHash,
  decodeTunePath,
  romanizeIndic,
  findOccasion,
  occasionTitle,
  buildSequence,
  KEY_ROOTS,
  type NoteStep,
} from '@swara/core';
import {
  useStore,
  selectSequence,
  selectPartnerSequence,
  selectScore,
  selectShareTarget,
} from './state/store.js';
import { LiveEngine } from './audio/LiveEngine.js';
import { PianoRoll } from './viz/PianoRoll.js';
import { Controls } from './components/Controls.js';
import { ExportPanel } from './components/ExportPanel.js';
import { HowItWorks } from './components/HowItWorks.js';
import { Presets } from './components/Presets.js';
import { ShareBar } from './components/ShareBar.js';
import { Ribbon } from './components/Ribbon.js';
import { NoteNames } from './components/NoteNames.js';
import { GiftPanel } from './components/GiftPanel.js';
import { MyTunes } from './components/MyTunes.js';
import { CompareNames } from './components/CompareNames.js';
import { Toast } from './components/Toast.js';
import { useShareSync } from './hooks/useShareSync.js';
import { haptic } from './platform/index.js';
import './styles/app.css';

interface Counts {
  visits: number;
  plays: number;
}

const PLAYBACK_ERROR =
  "Audio couldn't start. Check that this tab is allowed to play sound, then press Play again.";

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

function sensoryMotionAllowed(): boolean {
  return (
    typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function App(): React.JSX.Element {
  const state = useStore();
  const [engine] = useState(() => new LiveEngine());
  const [starting, setStarting] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [heardTune, setHeardTune] = useState(false);
  const [completedTune, setCompletedTune] = useState(false);
  const playbackRequestRef = useRef(0);
  const startingRef = useRef(false);
  const auditionResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const partnerInputRef = useRef<HTMLInputElement>(null);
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

  const sequence = useMemo(
    () => selectSequence(state),
    // Playback highlights update the store many times a second; the notes only depend on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.text, state.scale, state.key],
  );
  const partnerSeq = useMemo(
    () => selectPartnerSequence(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.partnerText, state.scale, state.key],
  );
  const shareDisplay = state.partnerText.trim()
    ? `${state.text} × ${state.partnerText}`
    : state.text;

  useEffect(() => {
    return () => {
      playbackRequestRef.current += 1;
      startingRef.current = false;
      if (auditionResetRef.current) clearTimeout(auditionResetRef.current);
      void engine.dispose();
    };
  }, [engine]);

  const resetPlaybackState = (): void => {
    const current = useStore.getState();
    current.setPlaying(false);
    current.setCurrentStep(null);
    current.setCurrentPartnerStep(null);
  };

  const stopPlayback = (): void => {
    playbackRequestRef.current += 1;
    startingRef.current = false;
    setStarting(false);
    engine.stop();
    resetPlaybackState();
  };

  // Compare-names playback: one pending "listen" at a time, resolved when it ends or is cut off.
  const compareResolveRef = useRef<((completed: boolean) => void) | null>(null);
  const endCompare = (completed: boolean): void => {
    const resolve = compareResolveRef.current;
    compareResolveRef.current = null;
    resolve?.(completed);
  };
  const listenTo = (text: string): Promise<boolean> => {
    endCompare(false);
    stopPlayback();
    const score = selectScore({ ...useStore.getState(), text, partnerText: '' });
    return new Promise<boolean>((resolve) => {
      compareResolveRef.current = resolve;
      engine
        .play(score, { onEnded: () => endCompare(true) })
        .then((started) => {
          if (!started) endCompare(false);
        })
        .catch(() => endCompare(false));
    });
  };
  const stopCompare = (): void => {
    endCompare(false);
    engine.stop();
  };

  const startPlayback = async (score: ReturnType<typeof selectScore>): Promise<void> => {
    endCompare(false);
    const request = ++playbackRequestRef.current;
    startingRef.current = true;
    setStarting(true);
    setPlaybackError(null);
    setCompletedTune(false);
    engine.stop();
    const current = useStore.getState();
    current.setCurrentStep(null);
    current.setCurrentPartnerStep(null);

    try {
      const started = await engine.play(score, {
        loop: current.loop,
        onStep: (i) => {
          if (request !== playbackRequestRef.current) return;
          const latest = useStore.getState();
          latest.setCurrentStep(i);
          if (i !== null && latest.haptics && sensoryMotionAllowed()) haptic();
        },
        onPartnerStep: (i) => {
          if (request === playbackRequestRef.current) {
            useStore.getState().setCurrentPartnerStep(i);
          }
        },
        onEnded: () => {
          if (request === playbackRequestRef.current) {
            resetPlaybackState();
            setCompletedTune(true);
          }
        },
      });

      if (!started || request !== playbackRequestRef.current) return;
      useStore.getState().setPlaying(true);
      setHeardTune(true);
      beacon('/api/play', setCounts);
    } catch {
      if (request !== playbackRequestRef.current) return;
      engine.stop();
      resetPlaybackState();
      setPlaybackError(PLAYBACK_ERROR);
    } finally {
      if (request === playbackRequestRef.current) {
        startingRef.current = false;
        setStarting(false);
      }
    }
  };

  const onPlay = async (btn?: HTMLButtonElement): Promise<void> => {
    if (state.playing) {
      stopPlayback();
      return;
    }
    if (startingRef.current) return;
    const score = selectScore(useStore.getState());
    if (score.events.length === 0) {
      state.showToast('Write something for Swara to play first! 🎤');
      return;
    }
    void btn;
    await startPlayback(score);
  };

  const onAudition = async (stepIndex: number, note: NoteStep): Promise<void> => {
    stopPlayback();
    setPlaybackError(null);
    state.setCurrentStep(stepIndex);
    if (auditionResetRef.current) clearTimeout(auditionResetRef.current);
    try {
      await engine.audition(note.midi, useStore.getState().instrument);
      auditionResetRef.current = setTimeout(() => {
        useStore.getState().setCurrentStep(null);
      }, 900);
    } catch {
      useStore.getState().setCurrentStep(null);
      setPlaybackError(PLAYBACK_ERROR);
    }
  };

  /** Play-as-you-type: sound the newest note when the text grows by a keystroke. */
  const soundTyped = (prev: string, next: string): void => {
    if (!next.startsWith(prev) || next.length === prev.length) return;
    const { scale, key, instrument, haptics } = useStore.getState();
    const before = buildSequence(prev, scale, KEY_ROOTS[key]).steps.length;
    const steps = buildSequence(next, scale, KEY_ROOTS[key]).steps;
    const added = steps.slice(before);
    const note = [...added].reverse().find((s): s is NoteStep => s.kind === 'note');
    if (!note) return;
    if (haptics) haptic();
    void engine.audition(note.midi, instrument, 0.22).catch(() => {});
  };

  const focusPartner = (): void => {
    setShowShareLanding(false);
    requestAnimationFrame(() => {
      partnerInputRef.current?.focus();
      partnerInputRef.current?.select();
    });
  };

  const remixAndPlay = (preset: string): void => {
    state.applyPreset(preset);
    requestAnimationFrame(() => void startPlayback(selectScore(useStore.getState())));
  };

  // Restart cleanly if a setting changes mid-play (incl. adding/editing the duet partner).
  const settingsKey = `${state.text}|${state.partnerText}|${state.scale}|${state.key}|${state.instrument}|${state.tempo}|${state.swingPercent}|${state.chords}|${state.drums}|${state.harmony}|${state.structure}|${state.loop}`;
  useEffect(() => {
    if (!state.playing && !startingRef.current) return;
    const request = playbackRequestRef.current;
    void Promise.resolve().then(() => {
      if (request !== playbackRequestRef.current) return;
      const score = selectScore(useStore.getState());
      if (score.events.length === 0) stopPlayback();
      else void startPlayback(score);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsKey]);

  const noteCount = sequence.steps.filter((s) => s.kind === 'note').length;
  const shareTarget = selectShareTarget(state);
  const saved = state.library.some((t) => t.path === shareTarget);
  const romanized = romanizeIndic(state.text);
  const phonetic = romanized !== state.text ? romanized.trim() : '';
  const tuneName = state.text.trim() || 'your words';

  return (
    <main className="app">
      {showShareLanding && state.text.trim() && (
        <div className="share-landing" role="region" aria-label="Shared tune">
          <div className="share-landing-copy">
            {state.occasion ? (
              <p className="share-landing-title" data-testid="gift-title">
                <span aria-hidden="true">{findOccasion(state.occasion).emoji} </span>
                <strong>{occasionTitle(state.occasion, shareDisplay)}</strong>
              </p>
            ) : (
              <p className="share-landing-title">
                🎶 <strong>{shareDisplay}</strong> was shared with you
              </p>
            )}
            {state.message && (
              <p className="share-landing-message" data-testid="gift-message">
                “{state.message}”
              </p>
            )}
            <p className="share-landing-sub">Tap play to hear it become music.</p>
          </div>
          <div className="share-landing-actions">
            <button
              ref={landingPlayRef}
              autoFocus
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
            <button type="button" className="btn ghost" onClick={focusPartner}>
              🎤 Add my name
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
          Write something meaningful and <em>hear it turn into music</em> 🎶 Each letter finds a
          note, then the circuit becomes <span className="pop">an instrument you can play</span>.
        </p>
      </header>

      <span className="hairline" aria-hidden="true" />

      <section className="instrument" aria-label="Compose">
        <div className="compose-heading">
          <label htmlFor="text">What should Swara play?</label>
        </div>
        <div className="input-row">
          <input
            id="text"
            type="text"
            className="text-input"
            aria-label="Name or sentence"
            placeholder="Type your name… or anything! ✍️"
            value={state.text}
            maxLength={120}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              const next = e.target.value;
              if (state.typingSound && !state.playing) soundTyped(state.text, next);
              state.setText(next);
              setHeardTune(false);
              setCompletedTune(false);
            }}
          />
          <button
            type="button"
            className={`btn play${state.playing ? ' is-playing' : ''}`}
            disabled={starting && !state.playing}
            aria-busy={starting && !state.playing}
            aria-describedby={playbackError ? 'playback-error' : undefined}
            onClick={(e) => void onPlay(e.currentTarget)}
          >
            <span className="play-icon" aria-hidden="true">
              {state.playing ? '■' : '▶'}
            </span>
            {state.playing ? 'Stop' : starting ? 'Starting…' : 'Play'}
          </button>
        </div>
        {phonetic && (
          <p className="phonetic-hint" data-testid="phonetic-hint">
            🗣️ Plays as <span className="mono">“{phonetic}”</span> — every sound finds its note.
          </p>
        )}
        <div className="quick-start">
          <button
            type="button"
            className="example-button"
            aria-pressed={state.typingSound}
            title="Hear each new note as you type"
            onClick={() => state.setTypingSound(!state.typingSound)}
          >
            🎹 Typing sounds{state.typingSound ? ' · on' : ''}
          </button>
          <span>Need a spark?</span>
          <button
            type="button"
            className="example-button"
            onClick={() => {
              state.setText('Moonlight spills across the quiet sea');
              state.applyPreset('Moonlit');
              setHeardTune(false);
              setCompletedTune(false);
            }}
          >
            Try “Moonlight”
          </button>
        </div>

        {playbackError && (
          <p id="playback-error" className="playback-error" role="alert">
            {playbackError}
          </p>
        )}

        <div className="vibe-stage" aria-label="Choose how it should feel">
          <p>
            <strong>Choose a vibe</strong>
            <span>One tap changes the whole arrangement.</span>
          </p>
          <Presets />
        </div>

        <div className="duet-row">
          <label htmlFor="partner" className="visually-hidden">
            Duet partner
          </label>
          <input
            ref={partnerInputRef}
            id="partner"
            type="text"
            className="text-input duet-input"
            placeholder="🎤 Add someone for a duet…"
            value={state.partnerText}
            maxLength={120}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              state.setPartnerText(e.target.value);
              setCompletedTune(false);
            }}
          />
        </div>

        <Ribbon sequence={sequence} currentStep={state.currentStep} />
        {partnerSeq && (
          <Ribbon sequence={partnerSeq} currentStep={state.currentPartnerStep} variant="duet" />
        )}
        {state.notation !== 'off' && (
          <NoteNames
            sequence={sequence}
            currentStep={state.currentStep}
            notation={state.notation}
          />
        )}
        <PianoRoll
          sequence={sequence}
          currentStep={state.currentStep}
          partner={partnerSeq}
          partnerStep={state.currentPartnerStep}
          onAudition={(stepIndex, note) => void onAudition(stepIndex, note)}
          sargam={state.notation === 'sargam'}
        />

        <div className="actions">
          <button type="button" className="btn ghost" onClick={() => state.surprise()}>
            ✨ Surprise me
          </button>
          <button type="button" className="btn ghost" onClick={() => state.randomName()}>
            🎲 Random name
          </button>
          <span className="meta mono">
            {noteCount} notes · {state.tempo} bpm
          </span>
        </div>
      </section>

      {heardTune && (
        <section className={`keepsake${completedTune ? ' is-resolved' : ''}`} aria-live="polite">
          <div className="keepsake-copy">
            <p className="eyebrow">{completedTune ? 'signal resolved' : 'your melody is alive'}</p>
            <h2>
              {completedTune ? `That’s the shape of ${tuneName}.` : 'Keep it, or change the light.'}
            </h2>
            <p>Replay it, hear the same words in a new mood, or invite someone into the circuit.</p>
          </div>
          <div className="keepsake-actions">
            <button
              type="button"
              className="btn"
              disabled={state.playing || starting}
              onClick={() => void onPlay()}
            >
              {state.playing || starting ? '♫ Playing…' : '▶ Replay'}
            </button>
            <button type="button" className="btn ghost" onClick={() => remixAndPlay('Moonlit')}>
              🌙 Moonlit remix
            </button>
            <button type="button" className="btn ghost" onClick={() => remixAndPlay('Festival')}>
              🎉 Festival remix
            </button>
            <button type="button" className="btn ghost" onClick={focusPartner}>
              🎤 Add someone
            </button>
            <button
              type="button"
              className="btn ghost"
              aria-pressed={saved}
              onClick={() => {
                state.saveCurrent();
                state.showToast('Saved to My tunes ♥');
              }}
            >
              {saved ? '♥ Saved' : '♡ Save to My tunes'}
            </button>
          </div>
          <div className="keepsake-share">
            <ShareBar />
          </div>
        </section>
      )}

      <GiftPanel />
      <CompareNames listen={listenTo} stop={stopCompare} />
      <Controls />
      {heardTune ? (
        <ExportPanel />
      ) : (
        <p className="export-gate mono">
          Play your melody once to unlock saving and ringtone tools.
        </p>
      )}
      <MyTunes />
      <HowItWorks />
      <Toast />

      <footer className="foot">
        <span className="mono">made to be played with · offline · no accounts · no cookies 💚</span>
        {counts && (
          <span className="mono foot-stats">
            🎵 {counts.plays.toLocaleString()} melodies played · {counts.visits.toLocaleString()}{' '}
            visits
          </span>
        )}
      </footer>
    </main>
  );
}
