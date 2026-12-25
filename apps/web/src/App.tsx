import { useEffect, useMemo, useRef, useState } from 'react';
import {
  decodeShareHash,
  decodeTunePath,
  romanizeIndic,
  findOccasion,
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
import { SoundPortrait } from './components/SoundPortrait.js';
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
import { getPlatform, haptic } from './platform/index.js';
import { useT, richText, LANGS, LANG_LABELS } from './i18n/index.js';
import './styles/app.css';

interface Counts {
  visits: number;
  plays: number;
}

/** Fire an anonymous counter beacon (no cookies/IDs); update the displayed totals from the reply. */
function beacon(path: string, set: (c: Counts) => void): void {
  // The counters live on the website's own origin; the native apps make no network requests.
  if (getPlatform() !== 'web') return;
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
  const t = useT();
  const [engine] = useState(() => new LiveEngine());
  const [playbackPosition] = useState(() => () => engine.position());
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
      setPlaybackError(t('playback.error'));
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
      state.showToast(t('play.empty'));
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
      setPlaybackError(t('playback.error'));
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
  const tuneName = state.text.trim() || t('after.yourWords');

  return (
    <main className="app">
      {showShareLanding && state.text.trim() && (
        <div className="share-landing" role="region" aria-label={t('landing.region')}>
          <div className="share-landing-copy">
            {state.occasion ? (
              <p className="share-landing-title" data-testid="gift-title">
                <span aria-hidden="true">{findOccasion(state.occasion).emoji} </span>
                <strong>{t(`occasionTitle.${state.occasion}`, { name: shareDisplay })}</strong>
              </p>
            ) : (
              <p className="share-landing-title">
                {richText(t('landing.shared'), { name: <strong>{shareDisplay}</strong> })}
              </p>
            )}
            {state.message && (
              <p className="share-landing-message" data-testid="gift-message">
                “{state.message}”
              </p>
            )}
            <p className="share-landing-sub">{t('landing.sub')}</p>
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
              {t('landing.play')}
            </button>
            <button type="button" className="btn ghost" onClick={focusPartner}>
              {t('landing.addName')}
            </button>
            <button
              type="button"
              className="btn ghost"
              aria-label={t('landing.dismiss')}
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
          <p className="tagline">{t('brand.tagline')}</p>
        </div>
        <p className="thesis">
          {richText(t('thesis.text'), {
            em: <em>{t('thesis.em')}</em>,
            pop: <span className="pop">{t('thesis.pop')}</span>,
          })}
        </p>
      </header>

      <span className="hairline" aria-hidden="true" />

      <section className="instrument" aria-label={t('compose.region')}>
        <div className="compose-heading">
          <label htmlFor="text">{t('compose.label')}</label>
        </div>
        <div className="input-row">
          <input
            id="text"
            type="text"
            className="text-input"
            aria-label={t('compose.input')}
            placeholder={t('compose.placeholder')}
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
            {state.playing ? t('play.stop') : starting ? t('play.starting') : t('play.play')}
          </button>
        </div>
        {phonetic && (
          <p className="phonetic-hint" data-testid="phonetic-hint">
            {richText(t('phonetic.hint'), { spelling: <span className="mono">“{phonetic}”</span> })}
          </p>
        )}
        <div className="quick-start">
          <button
            type="button"
            className="example-button"
            aria-pressed={state.typingSound}
            title={t('typing.title')}
            onClick={() => state.setTypingSound(!state.typingSound)}
          >
            {t('typing.button')}
            {state.typingSound ? t('typing.on') : ''}
          </button>
          <span>{t('spark.prompt')}</span>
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
            {t('spark.try')}
          </button>
        </div>

        {playbackError && (
          <p id="playback-error" className="playback-error" role="alert">
            {playbackError}
          </p>
        )}

        <div className="vibe-stage" aria-label={t('vibe.region')}>
          <p>
            <strong>{t('vibe.title')}</strong>
            <span>{t('vibe.sub')}</span>
          </p>
          <Presets />
        </div>

        <div className="duet-row">
          <label htmlFor="partner" className="visually-hidden">
            {t('duet.label')}
          </label>
          <input
            ref={partnerInputRef}
            id="partner"
            type="text"
            className="text-input duet-input"
            placeholder={t('duet.placeholder')}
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
            {t('actions.surprise')}
          </button>
          <button type="button" className="btn ghost" onClick={() => state.randomName()}>
            {t('actions.random')}
          </button>
          <span className="meta mono">
            {t('actions.meta', { notes: noteCount, bpm: state.tempo })}
          </span>
        </div>
      </section>

      <SoundPortrait sequence={sequence} partner={partnerSeq} position={playbackPosition} />

      {heardTune && (
        <section className={`keepsake${completedTune ? ' is-resolved' : ''}`} aria-live="polite">
          <div className="keepsake-copy">
            <p className="eyebrow">{completedTune ? t('after.resolved') : t('after.alive')}</p>
            <h2>{completedTune ? t('after.shape', { name: tuneName }) : t('after.keep')}</h2>
            <p>{t('after.body')}</p>
          </div>
          <div className="keepsake-actions">
            <button
              type="button"
              className="btn"
              disabled={state.playing || starting}
              onClick={() => void onPlay()}
            >
              {state.playing || starting ? t('after.playing') : t('after.replay')}
            </button>
            <button type="button" className="btn ghost" onClick={() => remixAndPlay('Moonlit')}>
              {t('after.moonlit')}
            </button>
            <button type="button" className="btn ghost" onClick={() => remixAndPlay('Festival')}>
              {t('after.festival')}
            </button>
            <button type="button" className="btn ghost" onClick={focusPartner}>
              {t('after.addSomeone')}
            </button>
            <button
              type="button"
              className="btn ghost"
              aria-pressed={saved}
              onClick={() => {
                state.saveCurrent();
                state.showToast(t('after.savedToast'));
              }}
            >
              {saved ? t('after.saved') : t('after.save')}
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
      {heardTune ? <ExportPanel /> : <p className="export-gate mono">{t('export.gate')}</p>}
      <MyTunes />
      <HowItWorks />
      <Toast />

      <footer className="foot">
        <span className="mono">{t('foot.tagline')}</span>
        <div className="lang-switch" role="group" aria-label={t('lang.group')}>
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              className={`lang-btn${state.lang === l ? ' is-selected' : ''}`}
              aria-pressed={state.lang === l}
              onClick={() => state.setLang(l)}
            >
              {LANG_LABELS[l]}
            </button>
          ))}
        </div>
        <a className="foot-link" href="/privacy.html">
          {t('foot.privacy')}
        </a>
        {counts && (
          <span className="mono foot-stats">
            {t('foot.stats', {
              plays: counts.plays.toLocaleString(state.lang === 'hi' ? 'hi-IN' : undefined),
              visits: counts.visits.toLocaleString(state.lang === 'hi' ? 'hi-IN' : undefined),
            })}
          </span>
        )}
      </footer>
    </main>
  );
}
