/**
 * Compare names — hear up to four names side by side in the current vibe. Made for choosing a
 * baby's name (or a band's): each gets its own contour, and "Listen to all" plays them in turn.
 */

import { useState } from 'react';
import { buildSequence, KEY_ROOTS, type NoteStep } from '@swara/core';
import { useStore } from '../state/store.js';
import { useT } from '../i18n/index.js';

const SLOTS = 4;

interface CompareNamesProps {
  /** Play one name in the current settings; resolves true when it ends, false if interrupted. */
  listen: (text: string) => Promise<boolean>;
  /** Stop any comparison playback. */
  stop: () => void;
}

function Contour({ notes }: { notes: readonly NoteStep[] }): React.JSX.Element {
  if (notes.length === 0) return <svg className="contour" aria-hidden="true" />;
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

export function CompareNames({ listen, stop }: CompareNamesProps): React.JSX.Element {
  const [names, setNames] = useState<string[]>(() => Array.from({ length: SLOTS }, () => ''));
  const [playing, setPlaying] = useState<number | null>(null);
  const scale = useStore((s) => s.scale);
  const key = useStore((s) => s.key);
  const setText = useStore((s) => s.setText);
  const t = useT();

  const filled = names.map((n, i) => ({ name: n.trim(), i })).filter((n) => n.name);

  const play = async (i: number): Promise<void> => {
    setPlaying(i);
    await listen(names[i]!.trim());
    setPlaying((p) => (p === i ? null : p));
  };

  const playAll = async (): Promise<void> => {
    for (const { i } of filled) {
      setPlaying(i);
      if (!(await listen(names[i]!.trim()))) break;
    }
    setPlaying(null);
  };

  return (
    <details className="compare">
      <summary className="btn ghost compare-summary">
        <span aria-hidden="true">⚖️</span> <strong>{t('compare.summary')}</strong>{' '}
        <span className="mono compare-summary-copy">{t('compare.summaryCopy')}</span>
      </summary>
      <div className="compare-panel">
        <p className="compare-hint">{t('compare.hint')}</p>
        <ol className="compare-list">
          {names.map((value, i) => {
            const notes = buildSequence(value, scale, KEY_ROOTS[key]).steps.filter(
              (s): s is NoteStep => s.kind === 'note',
            );
            const name = value.trim();
            return (
              <li key={i} className={playing === i ? 'is-playing' : undefined}>
                <label className="visually-hidden" htmlFor={`compare-${i}`}>
                  {t('compare.label', { n: i + 1 })}
                </label>
                <input
                  id={`compare-${i}`}
                  type="text"
                  className="text-input compare-input"
                  placeholder={t('compare.placeholder', { n: i + 1 })}
                  maxLength={120}
                  autoComplete="off"
                  spellCheck={false}
                  value={value}
                  onChange={(e) =>
                    setNames((all) => all.map((n, j) => (j === i ? e.target.value : n)))
                  }
                />
                <Contour notes={notes} />
                <span className="mono compare-count">
                  {t('compare.notes', { n: notes.length })}
                </span>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={!name}
                  aria-label={t('compare.listen', {
                    name: name || t('compare.placeholder', { n: i + 1 }),
                  })}
                  onClick={() => void play(i)}
                >
                  ▶
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={!name}
                  aria-label={t('compare.use', {
                    name: name || t('compare.placeholder', { n: i + 1 }),
                  })}
                  onClick={() => setText(name)}
                >
                  {t('compare.useButton')}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="compare-actions">
          <button
            type="button"
            className="btn"
            disabled={filled.length < 2 || playing !== null}
            onClick={() => void playAll()}
          >
            {t('compare.all')}
          </button>
          {playing !== null && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                stop();
                setPlaying(null);
              }}
            >
              {t('compare.stop')}
            </button>
          )}
        </div>
      </div>
    </details>
  );
}
