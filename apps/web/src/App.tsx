import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { flushSync } from 'react-dom';
import {
  findOccasion,
  buildSequence,
  KEY_ROOTS,
  MAX_FROM_LENGTH,
  normalizeFrom,
  sceneFor,
  SCENES,
  type NoteStep,
} from '@swara/core';
import { useStore, selectSequence, selectPartnerSequence, selectScore } from './state/store.js';
import { CLASSIC } from './state/presets.js';
import { LiveEngine } from './audio/LiveEngine.js';
import { PianoRoll } from './viz/PianoRoll.js';
import { Controls } from './components/Controls.js';
import { HowItWorks } from './components/HowItWorks.js';
import { Disclosure } from './components/Disclosure.js';
import { Icon } from './components/Icon.js';
import { OccasionTiles } from './components/OccasionTiles.js';
import { People, PeopleSoon } from './components/People.js';
import { MiniBar } from './components/MiniBar.js';
import { Presets } from './components/Presets.js';
import { NoteNames } from './components/NoteNames.js';
import { MyTunes } from './components/MyTunes.js';
import { CompareNames } from './components/CompareNames.js';
import { SendPanel } from './components/SendPanel.js';
import { Stage } from './components/Stage.js';
import { StatusLine } from './components/StatusLine.js';
import { arrivedFromLink, tuneFromLink, useShareSync } from './hooks/useShareSync.js';
import { usePeople } from './hooks/usePeople.js';
import { useSend } from './hooks/useSend.js';
import { tell } from './components/tell.js';
import { loadSender } from './state/sender.js';
import type { Person } from './state/people.js';
import { chooseLang, chooseOccasion, wishFor, wishSomeoneElse } from './state/wish.js';
import { getPlatform, haptic } from './platform/index.js';
import { useT, LANGS, LANG_LABELS } from './i18n/index.js';
import './styles/app.css';

interface Counts {
  visits: number;
  plays: number;
}

/** Dragging a slider or holding an arrow key should restart the tune once, not at every step. */
const PACE_DEBOUNCE_MS = 250;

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

function motionAllowed(): boolean {
  return (
    typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const isTextField = (el: Element | null): boolean =>
  el instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(el.type);

/** Pin the flower column only while all of it fits in the window, so every button stays reachable. */
function usePinWhenItFits(): (element: HTMLElement | null) => (() => void) | undefined {
  return useCallback((element) => {
    if (!element) return undefined;
    const update = (): void => {
      element.classList.toggle('is-pinned', element.offsetHeight + 32 <= window.innerHeight);
    };
    const ro = new ResizeObserver(update);
    ro.observe(element);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
}

export function App(): React.JSX.Element {
  const state = useStore();
  const t = useT();
  const [engine] = useState(() => new LiveEngine());
  const [playbackPosition] = useState(() => () => engine.position());
  const [starting, setStarting] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [needText, setNeedText] = useState(false);
  /** Opened from someone's link: show their tune first, and the rest of Swara afterwards. */
  const [recipient, setRecipient] = useState(arrivedFromLink);
  /** The recipient has heard (or stopped) the tune, so it is their turn. */
  const [heard, setHeard] = useState(false);
  /** The next steps are on offer: after the tune, its first pass if it loops, or if sound failed. */
  const [nextShown, setNextShown] = useState(false);
  const [playVisible, setPlayVisible] = useState(true);
  const [typing, setTyping] = useState(false);
  const [comparing, setComparing] = useState<string | null>(null);
  /** The link held one name, so the person who opened it can answer with a duet. */
  const [canReply] = useState(() => !tuneFromLink()?.partnerText.trim());
  /**
   * A tune is usually the recipient's own name, so the duet that answers it adds the sender, whose
   * name came with the link. A sender who sent their own name is answered with the recipient's.
   */
  const [duetWithSender] = useState(() => {
    const tune = tuneFromLink();
    const from = tune?.from ?? '';
    return from !== '' && from.toLowerCase() !== tune?.text.trim().toLowerCase();
  });
  const [replyName, setReplyName] = useState('');
  /** With a sender to play with, one button does it; the box is for another name. */
  const [otherName, setOtherName] = useState(false);
  /** Why the name in the box cannot be played: nothing to sing, or the tune's own name again. */
  const [replyNeed, setReplyNeed] = useState<'empty' | 'same' | null>(null);
  /** They added their name: the tune is now theirs to send back. */
  const [replied, setReplied] = useState(false);
  /** Someone who came to change the sound sees the sound settings, even in a wish. */
  const [soundOpen, setSoundOpen] = useState(false);
  const book = usePeople();
  const wishing = state.occasion !== null;
  const sending = useSend();
  const replyRef = useRef<HTMLInputElement>(null);
  const sentWish = useRef('');
  const sendBackRef = useRef<HTMLElement | null>(null);
  const togetherRef = useRef<HTMLButtonElement>(null);
  const playbackRequestRef = useRef(0);
  const startingRef = useRef(false);
  const auditionResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const partnerRef = useRef<HTMLInputElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const surpriseRef = useRef<HTMLButtonElement>(null);
  const soundTitleRef = useRef<HTMLHeadingElement>(null);
  const compareRef = useRef<HTMLElement>(null);
  const pinRef = usePinWhenItFits();
  useShareSync(!recipient || replied);

  // Anonymous global tally (visits/plays): count this visit once, show the running totals.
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
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');
  const name = state.partnerText.trim()
    ? `${state.text.trim()} × ${state.partnerText.trim()}`
    : state.text.trim();

  useEffect(() => {
    return () => {
      playbackRequestRef.current += 1;
      startingRef.current = false;
      if (auditionResetRef.current) clearTimeout(auditionResetRef.current);
      void engine.dispose();
    };
  }, [engine]);

  // The small Play bar: shown while the main Play is out of sight and nobody is typing.
  useEffect(() => {
    const button = playRef.current;
    if (!button) return;
    const seen = new IntersectionObserver(([entry]) => {
      setPlayVisible(entry?.isIntersecting ?? true);
    });
    seen.observe(button);
    return () => seen.disconnect();
  }, [recipient]);
  useEffect(() => {
    // Leaving a field by pressing a button: wait until the press is over, or the bar would slide
    // in under the pointer and swallow the click.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pressed = false;
    const update = (): void => setTyping(isTextField(document.activeElement));
    const updateSoon = (): void => {
      clearTimeout(timer);
      if (!pressed) timer = setTimeout(update, 60);
    };
    const onFocusIn = (): void => {
      if (isTextField(document.activeElement)) update();
      else updateSoon();
    };
    const press = (): void => {
      pressed = true;
    };
    const release = (): void => {
      pressed = false;
      updateSoon();
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', updateSoon);
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', updateSoon);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', release, true);
      document.removeEventListener('pointercancel', release, true);
    };
  }, []);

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
    if (useStore.getState().playing) {
      setHeard(true);
      setNextShown(true);
      // Stopping a shared tune reveals the next steps: say so, as the end of the tune does.
      state.announce(recipient && !replied ? t('landing.next') : '');
    }
    engine.stop();
    resetPlaybackState();
  };

  // Compare-names playback: one pending "listen" at a time, resolved when it ends or is cut off.
  const compareResolveRef = useRef<((completed: boolean) => void) | null>(null);
  const endCompare = (completed: boolean): void => {
    const resolve = compareResolveRef.current;
    if (!resolve) return;
    compareResolveRef.current = null;
    setComparing(null);
    resolve(completed);
  };
  const listenTo = (text: string): Promise<boolean> => {
    endCompare(false);
    stopPlayback();
    setComparing(text);
    state.announce(t('status.playing', { name: text }));
    const score = selectScore({
      ...useStore.getState(),
      text,
      partnerText: '',
      greeting: false,
    });
    return new Promise<boolean>((resolve) => {
      compareResolveRef.current = resolve;
      const finish = (completed: boolean): void => {
        if (compareResolveRef.current === resolve) endCompare(completed);
      };
      engine
        .play(score, { onEnded: () => finish(true) })
        .then((started) => {
          if (!started) finish(false);
        })
        .catch(() => finish(false));
    });
  };
  const stopCompare = (): void => {
    if (compareResolveRef.current) engine.stop();
    endCompare(false);
  };

  /** `deliberate`: the person pressed Play, as opposed to a restart after a change. */
  const startPlayback = async (deliberate: boolean, also = ''): Promise<void> => {
    const score = selectScore(useStore.getState());
    endCompare(false);
    const request = ++playbackRequestRef.current;
    startingRef.current = true;
    setStarting(true);
    setPlaybackError(null);
    engine.stop();
    const current = useStore.getState();
    current.setCurrentStep(null);
    current.setCurrentPartnerStep(null);

    try {
      const started = await engine.play(score, {
        loop: current.loop,
        voice: current.voice,
        onStep: (i) => {
          if (request !== playbackRequestRef.current) return;
          const latest = useStore.getState();
          latest.setCurrentStep(i);
          if (i !== null && latest.haptics && motionAllowed()) haptic();
        },
        onPartnerStep: (i) => {
          if (request === playbackRequestRef.current) {
            useStore.getState().setCurrentPartnerStep(i);
          }
        },
        onEnded: () => {
          if (request !== playbackRequestRef.current) return;
          resetPlaybackState();
          setHeard(true);
          setNextShown(true);
          state.announce(t(recipient ? 'status.finishedShared' : 'status.finished'));
        },
      });

      if (!started || request !== playbackRequestRef.current) return;
      useStore.getState().setPlaying(true);
      if (current.loop) {
        setTimeout(() => {
          if (request === playbackRequestRef.current) setNextShown(true);
        }, score.durationSec * 1000);
      }
      if (deliberate) {
        // Read the names now: a reply adds the second one just before it plays.
        const now = useStore.getState();
        const playing = now.partnerText.trim()
          ? `${now.text.trim()} × ${now.partnerText.trim()}`
          : now.text.trim();
        state.announce(`${t('status.playing', { name: playing })}${also ? `. ${also}` : ''}`);
        beacon('/api/play', setCounts);
      }
    } catch {
      if (request !== playbackRequestRef.current) return;
      engine.stop();
      resetPlaybackState();
      setPlaybackError(t('playback.error'));
      setNextShown(true);
    } finally {
      if (request === playbackRequestRef.current) {
        startingRef.current = false;
        setStarting(false);
      }
    }
  };

  const play = (): void => {
    if (startingRef.current) return;
    if (!hasNotes) {
      setPlaybackError(null);
      setNeedText(true);
      textRef.current?.focus();
      return;
    }
    void startPlayback(true);
  };
  /** Surprise me and Random name keep focus on their button, so say which words arrived. */
  const newWords = (change: () => void): void => {
    change();
    setNeedText(false);
    const { text, undo } = useStore.getState();
    state.announce(undo?.kind === 'words' ? t('status.words', { name: text }) : text);
  };
  const togglePlay = (): void => {
    if (state.playing) stopPlayback();
    else play();
  };

  const onAudition = async (stepIndex: number, note: NoteStep): Promise<void> => {
    endCompare(false);
    stopPlayback();
    setPlaybackError(null);
    state.setCurrentStep(stepIndex);
    if (auditionResetRef.current) clearTimeout(auditionResetRef.current);
    try {
      await engine.audition(note.midi, useStore.getState().instrument);
      auditionResetRef.current = setTimeout(() => {
        if (!useStore.getState().playing) useStore.getState().setCurrentStep(null);
      }, 900);
    } catch {
      useStore.getState().setCurrentStep(null);
      setPlaybackError(t('playback.error'));
    }
  };

  /** Typing sounds: play the newest note when the text grows by a keystroke. */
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

  // Escape stops the music, wherever focus is.
  const escapeRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    escapeRef.current = () => {
      if (state.playing || startingRef.current) stopPlayback();
      stopCompare();
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) {
        return;
      }
      escapeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Restart cleanly if a setting changes mid-play (incl. adding/editing the duet partner).
  const tuneKey = `${state.text}|${state.partnerText}|${state.scale}|${state.key}|${state.instrument}|${state.chords}|${state.drums}|${state.harmony}|${state.structure}|${state.loop}|${state.greeting && state.occasion}`;
  const paceKey = `${state.tempo}|${state.swingPercent}`;
  const lastTuneKey = useRef(tuneKey);
  useEffect(() => {
    const onlyPace = lastTuneKey.current === tuneKey;
    lastTuneKey.current = tuneKey;
    if (!useStore.getState().playing && !startingRef.current) return;
    const request = playbackRequestRef.current;
    const timer = setTimeout(
      () => {
        if (request !== playbackRequestRef.current) return;
        if (!useStore.getState().playing && !startingRef.current) return;
        if (selectScore(useStore.getState()).events.length === 0) stopPlayback();
        else void startPlayback(false);
      },
      onlyPace ? PACE_DEBOUNCE_MS : 0,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tuneKey, paceKey]);

  const goTo = (element: HTMLElement | null): void => {
    element?.scrollIntoView({ block: 'start', behavior: motionAllowed() ? 'smooth' : 'auto' });
    element?.focus({ preventScroll: true });
  };
  const toTop = (): void => {
    window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
    playRef.current?.focus({ preventScroll: true });
  };
  const leaveRecipientView = (focus: () => HTMLElement | null): void => {
    state.announce('');
    // The name in the link was the sender's. What this person sends next carries their own.
    if (!replied) state.hydrate({ from: loadSender() });
    flushSync(() => setRecipient(false));
    window.scrollTo(0, 0);
    focus()?.focus();
  };

  /** Answer a shared tune: a second name joins as a duet, and it plays at once. */
  const reply = (withName: string, isSender: boolean): void => {
    const added = normalizeFrom(withName);
    const sings = buildSequence(added, state.scale, KEY_ROOTS[state.key]).steps.some(
      (s) => s.kind === 'note',
    );
    // A name played with itself is no duet.
    const same = !isSender && added.toLowerCase() === state.text.trim().toLowerCase();
    if (!sings || same) {
      setReplyNeed(same ? 'same' : 'empty');
      replyRef.current?.focus();
      return;
    }
    setReplyNeed(null);
    state.setPartnerText(added);
    // What they send carries their own name if this device knows it. The name just added may be
    // anyone's, so it is never signed as theirs.
    // The sender's wish was written to them; it does not travel back with the answer.
    sentWish.current = state.message;
    state.hydrate({ from: loadSender(), message: '' });
    flushSync(() => setReplied(true));
    sendBackRef.current?.focus();
    const now = useStore.getState();
    const told = tell(t, selectSequence(now), selectPartnerSequence(now));
    void startPlayback(true, told ? `${told.title}. ${told.facts[0]}` : '');
  };
  /** A wrong name is one step back, on the same screen. */
  const changeReply = (): void => {
    stopPlayback();
    state.setPartnerText('');
    state.hydrate({ from: state.sentBy, message: sentWish.current });
    flushSync(() => {
      setReplied(false);
      setOtherName(true);
    });
    replyRef.current?.focus();
    replyRef.current?.select();
  };
  const wishAnother = (): void => {
    stopPlayback();
    wishSomeoneElse();
    setNeedText(false);
    window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
    textRef.current?.focus({ preventScroll: true });
    state.announce(t('send.anotherSaid'));
  };
  const wishPerson = (person: Person): void => {
    stopPlayback();
    wishFor(person.name, person.kind);
    setNeedText(false);
    toTop();
  };
  const tuneName = state.text.trim();
  const showBox = !duetWithSender || otherName;
  const sendBackLabel = state.sentBy ? t('reply.send', { name: state.sentBy }) : t('reply.sendAny');

  const playLabel = state.playing
    ? t('play.stop')
    : starting
      ? t('play.starting')
      : t(recipient && heard ? 'landing.replay' : 'play.play');
  const playButton = (
    <button
      ref={playRef}
      type="button"
      autoFocus={recipient}
      className={`btn play${state.playing ? ' is-playing' : ''}${recipient && heard ? ' is-replay' : ''}`}
      aria-busy={starting}
      aria-describedby={playbackError ? 'playback-error' : undefined}
      onClick={togglePlay}
    >
      <Icon name={state.playing ? 'stop' : 'play'} size={18} />
      <span>{playLabel}</span>
    </button>
  );
  const errorLine = playbackError && (
    <p id="playback-error" className="playback-error" role="alert">
      {playbackError}
    </p>
  );

  const hasTunes = state.library.length > 0;
  const languages = (
    <div className="lang-switch" role="group" aria-label={t('lang.group')}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={LANG_LABELS[l]}
          aria-pressed={state.lang === l}
          onClick={() => chooseLang(l)}
        >
          {l === 'en' ? 'EN' : LANG_LABELS[l]}
        </button>
      ))}
    </div>
  );
  const nav = !recipient && (
    <nav className={`page-nav${hasTunes ? ' has-tunes' : ''}`} aria-label={t('nav.label')}>
      <a
        href="#compare-names"
        onClick={(e) => {
          e.preventDefault();
          const summary = compareRef.current;
          if (summary?.parentElement instanceof HTMLDetailsElement) {
            summary.parentElement.open = true;
          }
          goTo(summary);
        }}
      >
        {t('compare.summary')}
      </a>
      {hasTunes && (
        <a
          href="#my-tunes"
          onClick={(e) => {
            e.preventDefault();
            goTo(document.getElementById('my-tunes-title'));
          }}
        >
          {t('nav.tunes', { n: state.library.length })}
        </a>
      )}
    </nav>
  );
  const header = (
    <header className="brand">
      <h1 className="wordmark" aria-label="Swara">
        {'SWARA'.split('').map((c, i) => (
          <span
            key={i}
            style={{ animationDelay: `${i * 60}ms`, backgroundPositionX: `${i * 25}%` }}
          >
            {c}
          </span>
        ))}
      </h1>
      {nav}
      {languages}
    </header>
  );

  if (recipient) {
    const ground = SCENES[sceneFor(state.occasion, state.scale, state.instrument)].base;
    const greeting = (
      <section className="greeting" aria-label={t('landing.region')}>
        {state.sentBy && !replied && (
          <p className="greeting-from" data-testid="sent-by">
            {t('landing.from', { name: state.sentBy })}
          </p>
        )}
        <h2 data-testid={state.occasion ? 'gift-title' : undefined}>
          {state.occasion ? (
            <>
              <span aria-hidden="true">{findOccasion(state.occasion).emoji} </span>
              {t(`occasionTitle.${state.occasion}`, { name })}
            </>
          ) : (
            t('landing.shared', { name })
          )}
        </h2>
        {state.message && (
          <p className="greeting-message" data-testid="gift-message">
            “{state.message}”
          </p>
        )}
        <div className="greeting-play">{playButton}</div>
        {errorLine}
      </section>
    );
    return (
      <div className="app is-recipient" style={{ '--ground': ground } as CSSProperties}>
        {header}
        <main className="recipient">
          <Stage
            sequence={sequence}
            partner={partnerSeq}
            position={playbackPosition}
            greeting={greeting}
          />
          {/* The space is kept from the start, so nothing moves when the tune ends. */}
          <section
            className={`your-turn${nextShown ? '' : ' is-waiting'}`}
            aria-label={t('landing.next')}
          >
            {canReply && !replied && !showBox && (
              <>
                <button
                  ref={togetherRef}
                  type="button"
                  className="btn send-btn reply-together"
                  onClick={() => reply(state.sentBy, true)}
                >
                  {t('reply.together', { a: tuneName, b: state.sentBy })}
                </button>
                <button
                  type="button"
                  className="quiet-btn reply-other"
                  onClick={() => {
                    flushSync(() => setOtherName(true));
                    replyRef.current?.focus();
                  }}
                >
                  {t('reply.other')}
                </button>
              </>
            )}
            {canReply && !replied && showBox && (
              <form
                className="reply"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  reply(replyName, false);
                }}
              >
                <label htmlFor="reply-name">{t('reply.label', { name: tuneName })}</label>
                <div className="input-row">
                  <input
                    ref={replyRef}
                    id="reply-name"
                    type="text"
                    className="text-input"
                    placeholder={t('reply.placeholder')}
                    value={replyName}
                    maxLength={MAX_FROM_LENGTH}
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    aria-invalid={replyNeed !== null || undefined}
                    aria-describedby={replyNeed !== null ? 'reply-need' : undefined}
                    onChange={(e) => {
                      setReplyName(e.target.value);
                      setReplyNeed(null);
                    }}
                  />
                  <button type="submit" className="btn send-btn">
                    {t('reply.play')}
                  </button>
                </div>
                {replyNeed && (
                  <p id="reply-need" className="need-text" role="alert">
                    {replyNeed === 'same' ? t('reply.same', { name: tuneName }) : t('reply.need')}
                  </p>
                )}
                {duetWithSender && (
                  <button
                    type="button"
                    className="quiet-btn reply-other"
                    onClick={() => {
                      setReplyNeed(null);
                      flushSync(() => setOtherName(false));
                      togetherRef.current?.focus();
                    }}
                  >
                    {t('reply.withSender', { name: state.sentBy })}
                  </button>
                )}
              </form>
            )}
            {replied && (
              <div className="reply-send">
                {/* A real link opens WhatsApp where the browser has no share menu, as Send does. */}
                {sending.mode === 'whatsapp' ? (
                  <a
                    ref={(el) => {
                      sendBackRef.current = el;
                    }}
                    className="btn send-btn"
                    href={sending.whatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-describedby="reply-hint"
                  >
                    <Icon name="send" size={22} />
                    {sendBackLabel}
                  </a>
                ) : (
                  <button
                    ref={(el) => {
                      sendBackRef.current = el;
                    }}
                    type="button"
                    className="btn send-btn"
                    aria-describedby="reply-hint"
                    onClick={() => void sending.send()}
                  >
                    <Icon name="send" size={22} />
                    {sendBackLabel}
                  </button>
                )}
                <p id="reply-hint" className="hint">
                  {t(
                    sending.mode === 'whatsapp'
                      ? 'reply.hintWhatsapp'
                      : sending.mode === 'copy'
                        ? 'reply.hintCopy'
                        : 'reply.hintSheet',
                  )}{' '}
                  {t('send.preview')} “{sending.line}”
                </p>
                <button type="button" className="quiet-btn" onClick={changeReply}>
                  <Icon name="undo" size={16} />
                  {t('reply.change')}
                </button>
              </div>
            )}
            <button
              type="button"
              className={canReply ? 'btn' : 'btn send-btn'}
              onClick={() => {
                stopPlayback();
                state.hydrate({
                  text: '',
                  partnerText: '',
                  occasion: null,
                  message: '',
                  loop: false,
                  from: loadSender(),
                });
                state.applyPreset(CLASSIC);
                leaveRecipientView(() => textRef.current);
              }}
            >
              {t('landing.mine')}
            </button>
            {!canReply && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  leaveRecipientView(() => partnerRef.current);
                  partnerRef.current?.select();
                }}
              >
                {t('landing.duet')}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSoundOpen(true);
                leaveRecipientView(() => soundTitleRef.current);
              }}
            >
              {t('landing.change')}
            </button>
          </section>
        </main>
        <StatusLine />
      </div>
    );
  }

  const canUndo = state.undo?.kind === 'words';
  const soundSettings = (
    <>
      <Presets />
      <div className="field">
        <label htmlFor="partner">{t('duet.label')}</label>
        <input
          ref={partnerRef}
          id="partner"
          type="text"
          className="text-input"
          placeholder={t('duet.placeholder')}
          value={state.partnerText}
          maxLength={120}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => state.setPartnerText(e.target.value)}
        />
      </div>
      <Controls />
    </>
  );
  const playItYourself = hasNotes && (
    <section className="card" aria-labelledby="self-title">
      <h2 id="self-title">{t('circuit.title')}</h2>
      <PianoRoll
        sequence={sequence}
        currentStep={state.currentStep}
        partner={partnerSeq}
        partnerStep={state.currentPartnerStep}
        onAudition={(stepIndex, note) => void onAudition(stepIndex, note)}
        sargam={state.notation === 'sargam'}
      />
      {state.notation !== 'off' && (
        <NoteNames sequence={sequence} currentStep={state.currentStep} notation={state.notation} />
      )}
    </section>
  );
  const showBar = !typing && !playVisible && (comparing !== null || hasNotes);

  return (
    <div className="app">
      {header}
      <main>
        <div className="workspace">
          <section className="compose" aria-label={t('compose.region')}>
            <PeopleSoon book={book} onWish={wishPerson} />
            <h2 className="promise">{t(wishing ? 'compose.wishTitle' : 'compose.promise')}</h2>
            <OccasionTiles />
            <div className="input-row">
              <label htmlFor="text" className="visually-hidden">
                {t('compose.input')}
              </label>
              <input
                ref={textRef}
                id="text"
                type="text"
                className="text-input"
                placeholder={t(wishing ? 'compose.wishPlaceholder' : 'compose.placeholder')}
                value={state.text}
                maxLength={120}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                aria-invalid={needText || undefined}
                aria-describedby={needText ? 'need-text' : undefined}
                onChange={(e) => {
                  const next = e.target.value;
                  if (state.typingSound && !state.playing) soundTyped(state.text, next);
                  state.setText(next);
                  setNeedText(false);
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                  // On a phone, put the keyboard away so the flower is in view.
                  if (hasNotes && matchMedia('(pointer: coarse)').matches) e.currentTarget.blur();
                  play();
                }}
              />
              {playButton}
            </div>
            {needText ? (
              <p id="need-text" className="need-text" role="alert">
                {t(state.text.trim() ? 'compose.needLetters' : 'compose.needText')}
              </p>
            ) : (
              errorLine
            )}
            {wishing ? (
              <div className="wish-tools">
                <p className="hint">{t('compose.family')}</p>
                <div className="helpers">
                  <button
                    type="button"
                    className="quiet-btn"
                    onClick={() => {
                      flushSync(() => chooseOccasion(null));
                      textRef.current?.focus();
                    }}
                  >
                    <Icon name="close" size={16} />
                    {t('compose.plain')}
                  </button>
                  {state.undo && (
                    <button
                      type="button"
                      className="quiet-btn is-on"
                      aria-label={canUndo ? t('actions.undoAria') : undefined}
                      onClick={() => {
                        state.undoLast();
                        textRef.current?.focus();
                      }}
                    >
                      <Icon name="undo" size={16} />
                      {t(canUndo ? 'actions.undo' : 'gift.undoSound')}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="helpers">
                <button
                  ref={surpriseRef}
                  type="button"
                  className="quiet-btn"
                  onClick={() => newWords(state.surprise)}
                >
                  <Icon name="wand" size={16} />
                  {t('actions.surprise')}
                </button>
                <button
                  type="button"
                  className="quiet-btn"
                  onClick={() => newWords(state.randomName)}
                >
                  <Icon name="dice" size={16} />
                  {t('actions.random')}
                </button>
                {canUndo ? (
                  <button
                    type="button"
                    className="quiet-btn is-on"
                    aria-label={t('actions.undoAria')}
                    onClick={() => {
                      surpriseRef.current?.focus();
                      state.undoLast();
                    }}
                  >
                    <Icon name="undo" size={16} />
                    {t('actions.undo')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`quiet-btn${state.typingSound ? ' is-on' : ''}`}
                    aria-pressed={state.typingSound}
                    onClick={() => state.setTypingSound(!state.typingSound)}
                  >
                    <Icon name={state.typingSound ? 'check' : 'keys'} size={16} />
                    {t('typing.button')}
                  </button>
                )}
              </div>
            )}
          </section>

          <div ref={pinRef} className="result">
            <Stage sequence={sequence} partner={partnerSeq} position={playbackPosition} />
            {(hasNotes || wishing) && (
              <SendPanel sequence={sequence} onAnother={wishAnother} onRecord={stopPlayback} />
            )}
          </div>

          <div className="tuning">
            {wishing && !soundOpen ? (
              <Disclosure title={t('presets.title')}>
                {soundSettings}
                {playItYourself}
              </Disclosure>
            ) : (
              <>
                <section className="card" aria-labelledby="sound-title">
                  <h2 id="sound-title" ref={soundTitleRef} tabIndex={-1}>
                    {t('presets.title')}
                  </h2>
                  {soundSettings}
                </section>
                {playItYourself}
              </>
            )}
          </div>
        </div>

        <div className="rest">
          <CompareNames
            listen={listenTo}
            stop={stopCompare}
            summaryRef={compareRef}
            onUse={(chosen) => {
              stopCompare();
              state.setText(chosen);
              state.setPartnerText('');
              state.showToast(t('compare.used', { name: chosen }));
              textRef.current?.focus();
            }}
          />
          <People book={book} onWish={wishPerson} />
          <MyTunes onOpen={toTop} onEmpty={() => playRef.current?.focus()} />
          <HowItWorks />
        </div>
      </main>

      <footer className="foot">
        <p>
          {t('foot.private')}
          {getPlatform() === 'web' && ` ${t('foot.counts')}`}
        </p>
        {counts && (
          <p>
            {t('foot.stats', {
              plays: counts.plays.toLocaleString(state.lang === 'en' ? undefined : 'hi-IN'),
              visits: counts.visits.toLocaleString(state.lang === 'en' ? undefined : 'hi-IN'),
            })}
          </p>
        )}
        <p>
          {t('foot.credit')} <a href="/privacy.html">{t('foot.privacy')}</a>
        </p>
      </footer>

      {showBar && (
        <MiniBar
          name={comparing ?? name}
          playing={comparing !== null || state.playing}
          onToggle={() => {
            if (comparing !== null) stopCompare();
            else togglePlay();
          }}
          onLostFocus={() => playRef.current?.focus({ preventScroll: true })}
        />
      )}
      <StatusLine />
    </div>
  );
}
