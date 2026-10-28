/** The settings panel: mood, key, instrument, tempo, swing, and voice/loop toggles. */

import { SCALE_NAMES, KEY_NAMES, INSTRUMENTS, isRaga } from '@swara/core';
import { useStore, type Notation } from '../state/store.js';
import { useT } from '../i18n/index.js';

const NOTATIONS: readonly Notation[] = ['off', 'western', 'sargam'];

export function Controls(): React.JSX.Element {
  const s = useStore();
  const t = useT();
  const raga = isRaga(s.scale);

  return (
    <details className="fine-tune">
      <summary className="btn ghost fine-tune-summary">
        <strong>{t('controls.summary')}</strong>{' '}
        <span className="mono fine-tune-summary-copy">{t('controls.summaryCopy')}</span>
      </summary>
      <div className="fine-tune-panel">
        <section className="controls" aria-label={t('controls.region')}>
          <div className="control">
            <label htmlFor="mood">{t('controls.mood')}</label>
            <select id="mood" value={s.scale} onChange={(e) => s.setScale(e.target.value as never)}>
              <optgroup label={t('controls.western')}>
                {SCALE_NAMES.filter((n) => !isRaga(n)).map((n) => (
                  <option key={n} value={n}>
                    {t(`scale.${n}`)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t('controls.ragas')}>
                {SCALE_NAMES.filter(isRaga).map((n) => (
                  <option key={n} value={n}>
                    {t(`scale.${n}`)}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="control">
            <label htmlFor="key">{t('controls.key')}</label>
            <select id="key" value={s.key} onChange={(e) => s.setKey(e.target.value as never)}>
              {KEY_NAMES.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="control">
            <label htmlFor="instrument">{t('controls.instrument')}</label>
            <select
              id="instrument"
              value={s.instrument}
              onChange={(e) => s.setInstrument(e.target.value as never)}
            >
              {INSTRUMENTS.map((i) => (
                <option key={i} value={i}>
                  {t(`instrument.${i}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="control">
            <label htmlFor="notation">{t('controls.notation')}</label>
            <select
              id="notation"
              value={s.notation}
              onChange={(e) => s.setNotation(e.target.value as Notation)}
            >
              {NOTATIONS.map((n) => (
                <option key={n} value={n}>
                  {t(`notation.${n}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="control">
            <label htmlFor="tempo">{t('controls.tempo', { bpm: s.tempo })}</label>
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
            <label htmlFor="swing">{t('controls.swing', { pct: s.swingPercent })}</label>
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
            <legend>{t('controls.voices')}</legend>
            <label title={raga ? t('controls.chordsRaga') : undefined}>
              <input
                type="checkbox"
                checked={s.chords}
                onChange={(e) => s.setChords(e.target.checked)}
              />
              {t('controls.chords')}
            </label>
            <label title={raga ? t('controls.drumsRaga') : undefined}>
              <input
                type="checkbox"
                checked={s.drums}
                onChange={(e) => s.setDrums(e.target.checked)}
              />
              {t('controls.drums')}
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.harmony}
                onChange={(e) => s.setHarmony(e.target.checked)}
              />
              {t('controls.harmony')}
            </label>
            <label title={t('controls.structureTitle')}>
              <input
                type="checkbox"
                checked={s.structure}
                onChange={(e) => s.setStructure(e.target.checked)}
              />
              {t('controls.structure')}
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.loop}
                onChange={(e) => s.setLoop(e.target.checked)}
              />
              {t('controls.loop')}
            </label>
            <label title={t('controls.hapticsTitle')}>
              <input
                type="checkbox"
                checked={s.haptics}
                onChange={(e) => s.setHaptics(e.target.checked)}
              />
              {t('controls.haptics')}
            </label>
          </fieldset>
        </section>
      </div>
    </details>
  );
}
