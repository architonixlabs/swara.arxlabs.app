/** The settings panel: mood, key, instrument, tempo, swing, and voice/loop toggles. */

import { SCALE_NAMES, KEY_NAMES, INSTRUMENTS, isRaga } from '@swara/core';
import { useStore, type Notation } from '../state/store.js';

const SCALE_LABELS: Record<string, string> = {
  'pentatonic-major': 'Open & bright (Pentatonic Major)',
  'pentatonic-minor': 'Spare & wistful (Pentatonic Minor)',
  major: 'Bright & resolved (Major)',
  minor: 'Tender & shadowy (Minor)',
  dorian: 'Soulful & hopeful (Dorian)',
  lydian: 'Airy & wonder-filled (Lydian)',
  hirajoshi: 'Delicate & spacious (Hirajoshi)',
  blues: 'Earthy & expressive (Blues)',
  bhupali: 'Serene & devotional (Raga Bhupali)',
  yaman: 'Romantic evening (Raga Yaman)',
  bhairav: 'Solemn dawn (Raga Bhairav)',
  bhairavi: 'Tender & yearning (Raga Bhairavi)',
  kafi: 'Playful spring (Raga Kafi)',
  malkauns: 'Deep midnight (Raga Malkauns)',
  hamsadhwani: 'Joyful & auspicious (Raga Hamsadhwani)',
};

const NOTATION_LABELS: Record<Notation, string> = {
  off: 'Hidden',
  western: 'Western (C D E)',
  sargam: 'Sargam (Sa Re Ga)',
};

const INSTRUMENT_LABELS: Record<string, string> = {
  musicbox: 'Music Box',
  pluck: 'Pluck',
  marimba: 'Marimba',
  bells: 'Bells',
  pad: 'Pad',
  sitar: 'Sitar',
  bansuri: 'Bansuri (flute)',
};

export function Controls(): React.JSX.Element {
  const s = useStore();
  const raga = isRaga(s.scale);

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
              <optgroup label="Western moods">
                {SCALE_NAMES.filter((n) => !isRaga(n)).map((n) => (
                  <option key={n} value={n}>
                    {SCALE_LABELS[n]}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Indian ragas · tanpura & tabla">
                {SCALE_NAMES.filter(isRaga).map((n) => (
                  <option key={n} value={n}>
                    {SCALE_LABELS[n]}
                  </option>
                ))}
              </optgroup>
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
            <label htmlFor="notation">Note names</label>
            <select
              id="notation"
              value={s.notation}
              onChange={(e) => s.setNotation(e.target.value as Notation)}
            >
              {(Object.keys(NOTATION_LABELS) as Notation[]).map((n) => (
                <option key={n} value={n}>
                  {NOTATION_LABELS[n]}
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
            <label title={raga ? 'In a raga: the tanpura drone' : undefined}>
              <input
                type="checkbox"
                checked={s.chords}
                onChange={(e) => s.setChords(e.target.checked)}
              />
              Chords
            </label>
            <label title={raga ? 'In a raga: the tabla (Keherwa theka)' : undefined}>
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
