/**
 * Compare names — hear up to four names side by side in the current vibe. Made for choosing a
 * baby's name (or a band's): each gets its own contour, and "Listen to all" plays them in turn.
 */

import { useState, type Ref } from 'react';
import { buildSequence, KEY_ROOTS, type NoteStep } from '@swara/core';
import { useStore } from '../state/store.js';
import { useT } from '../i18n/index.js';
import { Disclosure } from './Disclosure.js';
import { Icon } from './Icon.js';

const SLOTS = 4;

interface CompareNamesProps {
  /** Play one name in the current settings; resolves true when it ends, false if interrupted. */
  listen: (text: string) => Promise<boolean>;
  /** Stop any comparison playback. */
  stop: () => void;
  /** Put a name in the main field. */
  onUse: (name: string) => void;
  summaryRef: Ref<HTMLElement>;
}

function Contour({ notes }: { notes: readonly NoteStep[] }): React.JSX.Element {
  const lo = Math.min(...notes.map((n) => n.midi));
  const hi = Math.max(...notes.map((n) => n.midi));
  const span = Math.max(1, hi - lo);
  const points = notes
    .map((n, i) => {
      const x = notes.length === 1 ? 50 : (i / (notes.length - 1)) * 96 + 2;
      const y = 22 - ((n.midi - lo) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg className="contour" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} />
    </svg>
  );
}

export function CompareNames({
  listen,
  stop,
  onUse,
  summaryRef,
}: CompareNamesProps): React.JSX.Element {
  const [names, setNames] = useState<string[]>(() => Array.from({ length: SLOTS }, () => ''));
  const [playing, setPlaying] = useState<number | null>(null);
  const scale = useStore((s) => s.scale);
  const key = useStore((s) => s.key);
  const t = useT();

  const filled = names.map((n, i) => ({ name: n.trim(), i })).filter((n) => n.name);

  const halt = (): void => {
    stop();
    setPlaying(null);
  };

  const play = async (i: number): Promise<void> => {
    setPlaying(i);
    await listen(names[i]!.trim());
    setPlaying((p) => (p === i ? null : p));
  };

  const playAll = async (): Promise<void> => {
    for (const { i } of filled) {
      setPlaying(i);
      if (!(await listen(names[i]!.trim()))) {
        // Something else took over: only clear the highlight if it is still this row's.
        setPlaying((p) => (p === i ? null : p));
        return;
      }
    }
    setPlaying(null);
  };

  const canPlayAll = playing !== null || filled.length >= 2;

  return (
    <Disclosure
      id="compare-names"
      className="compare"
      title={t('compare.summary')}
      summaryRef={summaryRef}
    >
      <p className="hint">{t('compare.hint')}</p>
      <ol className="compare-list">
        {names.map((value, i) => {
          const notes = buildSequence(value, scale, KEY_ROOTS[key]).steps.filter(
            (s): s is NoteStep => s.kind === 'note',
          );
          const name = value.trim();
          const label = name || t('compare.placeholder', { n: i + 1 });
          const isPlaying = playing === i;
          return (
            <li key={i} className={isPlaying ? 'is-playing' : undefined}>
              <label className="visually-hidden" htmlFor={`compare-${i}`}>
                {t('compare.label', { n: i + 1 })}
              </label>
              <input
                id={`compare-${i}`}
                type="text"
                className="text-input"
                placeholder={t('compare.placeholder', { n: i + 1 })}
                maxLength={120}
                autoComplete="off"
                spellCheck={false}
                value={value}
                onChange={(e) =>
                  setNames((all) => all.map((n, j) => (j === i ? e.target.value : n)))
                }
              />
              <span className="compare-shape">
                {notes.length > 0 && (
                  <>
                    <Contour notes={notes} />
                    <span className="compare-count">{t('compare.notes', { n: notes.length })}</span>
                  </>
                )}
              </span>
              <button
                type="button"
                className="btn"
                disabled={notes.length === 0}
                aria-label={t(isPlaying ? 'compare.stopOne' : 'compare.listen', { name: label })}
                onClick={() => (isPlaying ? halt() : void play(i))}
              >
                <Icon name={isPlaying ? 'stop' : 'play'} size={16} />
                {t(isPlaying ? 'play.stop' : 'play.play')}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!name}
                aria-label={t('compare.use', { name: label })}
                onClick={() => onUse(name)}
              >
                {t('compare.useButton')}
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="btn"
        aria-disabled={!canPlayAll}
        onClick={() => {
          if (playing !== null) halt();
          else if (canPlayAll) void playAll();
        }}
      >
        <Icon name={playing !== null ? 'stop' : 'play'} size={16} />
        {t(playing !== null ? 'compare.stop' : 'compare.all')}
      </button>
    </Disclosure>
  );
}
