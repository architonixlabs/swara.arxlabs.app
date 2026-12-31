/** "Add your voice": a few spoken seconds that go into the video, over the tune. */

import { useEffect, useRef, useState } from 'react';
import { recordVoice, VOICE_MAX_SEC, type VoiceRecording } from '../audio/voice.js';
import { useT } from '../i18n/index.js';
import { useStore } from '../state/store.js';
import { Icon } from './Icon.js';

export function VoiceRow({ onStart }: { onStart: () => void }): React.JSX.Element {
  const voice = useStore((s) => s.voice);
  const setVoice = useStore((s) => s.setVoice);
  const announce = useStore((s) => s.announce);
  const t = useT();
  const [phase, setPhase] = useState<'idle' | 'asking' | 'recording'>('idle');
  const [left, setLeft] = useState(VOICE_MAX_SEC);
  const [problem, setProblem] = useState<'voice.denied' | 'voice.empty' | null>(null);
  const recording = useRef<VoiceRecording | null>(null);
  const mounted = useRef(true);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recording.current?.stop();
    };
  }, []);
  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const start = async (): Promise<void> => {
    // Without this the tune would be recorded along with the voice.
    onStart();
    setProblem(null);
    setPhase('asking');
    try {
      const now = await recordVoice();
      recording.current = now;
      if (!mounted.current) now.stop();
      else {
        setLeft(VOICE_MAX_SEC);
        setPhase('recording');
        announce(t('voice.recording'));
      }
      const clip = await now.clip;
      if (!mounted.current) return;
      if (clip) {
        setVoice(clip);
        announce(t('voice.ready'));
      } else setProblem('voice.empty');
    } catch {
      if (mounted.current) setProblem('voice.denied');
    } finally {
      recording.current = null;
      if (mounted.current) setPhase('idle');
    }
  };

  return (
    <div className="voice">
      <div className="button-row">
        <button
          ref={button}
          type="button"
          className={`btn${phase === 'recording' ? ' is-recording' : ''}`}
          aria-describedby="voice-hint"
          aria-disabled={phase === 'asking'}
          onClick={() => {
            if (phase === 'recording') recording.current?.stop();
            else if (phase === 'idle') void start();
          }}
        >
          <Icon name={phase === 'recording' ? 'stop' : 'mic'} />
          {phase === 'recording'
            ? t('voice.stop', { n: left })
            : phase === 'asking'
              ? t('voice.starting')
              : t(voice ? 'voice.again' : 'voice.add')}
        </button>
        {voice && phase === 'idle' && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setVoice(null);
              announce(t('voice.removed'));
              button.current?.focus();
            }}
          >
            <Icon name="close" />
            {t('voice.remove')}
          </button>
        )}
      </div>
      {problem ? (
        <p id="voice-hint" className="need-text" role="alert">
          {t(problem)}
        </p>
      ) : (
        <p id="voice-hint" className="hint">
          {t(voice ? 'voice.ready' : 'voice.hint')}
        </p>
      )}
    </div>
  );
}
