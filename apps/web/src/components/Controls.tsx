/** The settings panel: mood, key, instrument, tempo, swing, and voice/loop toggles. */

import { SCALE_NAMES, KEY_NAMES, INSTRUMENTS } from '@swara/core';
import { useStore } from '../state/store.js';

const SCALE_LABELS: Record<string, string> = {
  'pentatonic-major': 'Open & bright (Pentatonic Major)',
  'pentatonic-minor': 'Spare & wistful (Pentatonic Minor)',
  major: 'Bright & resolved (Major)',
  minor: 'Tender & shadowy (Minor)',
  dorian: 'Soulful & hopeful (Dorian)',
  lydian: 'Airy & wonder-filled (Lydian)',
  hirajoshi: 'Delicate & spacious (Hirajoshi)',
  blues: 'Earthy & expressive (Blues)',
};

const INSTRUMENT_LABELS: Record<string, string> = {
  musicbox: 'Music Box',
  pluck: 'Pluck',
  marimba: 'Marimba',
  bells: 'Bells',
  pad: 'Pad',
};

export function Controls(): React.JSX.Element {
  const s = useStore();

  return (
    <details className="fine-tune">
      <summary className="btn ghost fine-tune-summary">
        <strong>Fine-tune</strong>{' '}
        <span className="mono fine-tune-summary-copy">· scale, key, tempo &amp; voices</span>
      </summary>
      <div className="fine-tune-panel">
        <section className="controls" aria-label="Music settings">
          <div className="control">
            <label htmlFor="mood">Mood</label>
            <select id="mood" value={s.scale} onChange={(e) => s.setScale(e.target.value as never)}>
              {SCALE_NAMES.map((n) => (
                <option key={n} value={n}>
                  {SCALE_LABELS[n]}
                </option>
              ))}
            </select>
          </div>

          <div className="control">
            <label htmlFor="key">Key</label>
            <select id="key" value={s.key} onChange={(e) => s.setKey(e.target.value as never)}>
              {KEY_NAMES.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="control">
            <label htmlFor="instrument">Instrument</label>
            <select
              id="instrument"
              value={s.instrument}
              onChange={(e) => s.setInstrument(e.target.value as never)}
            >
              {INSTRUMENTS.map((i) => (
                <option key={i} value={i}>
                  {INSTRUMENT_LABELS[i]}
                </option>
              ))}
            </select>
          </div>

          <div className="control">
            <label htmlFor="tempo">Tempo · {s.tempo} bpm</label>
            <input
              id="tempo"
              type="range"
              min={40}
              max={220}
              value={s.tempo}
              onChange={(e) => s.setTempo(Number(e.target.value))}
            />
          </div>

          <div className="control">
            <label htmlFor="swing">Swing · {s.swingPercent}%</label>
            <input
              id="swing"
              type="range"
              min={0}
              max={36}
              value={s.swingPercent}
              onChange={(e) => s.setSwingPercent(Number(e.target.value))}
            />
          </div>

          <fieldset className="toggles">
            <legend>Voices</legend>
            <label>
              <input
                type="checkbox"
                checked={s.chords}
                onChange={(e) => s.setChords(e.target.checked)}
              />
              Chords
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.drums}
                onChange={(e) => s.setDrums(e.target.checked)}
              />
              Drums
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.harmony}
                onChange={(e) => s.setHarmony(e.target.checked)}
              />
              Harmony
            </label>
            <label title="Intro, build and a resolving ending">
              <input
                type="checkbox"
                checked={s.structure}
                onChange={(e) => s.setStructure(e.target.checked)}
              />
              Structure
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.loop}
                onChange={(e) => s.setLoop(e.target.checked)}
              />
              Loop
            </label>
            <label title="Pulse a light vibration on each note (supported devices)">
              <input
                type="checkbox"
                checked={s.haptics}
                onChange={(e) => s.setHaptics(e.target.checked)}
              />
              Haptics
            </label>
          </fieldset>
        </section>
      </div>
    </details>
  );
}
