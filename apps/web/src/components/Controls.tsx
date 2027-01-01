/** Fine-tune: mood, key, instrument, tempo, swing, and voice/loop toggles. */

import { SCALE_NAMES, KEY_NAMES, INSTRUMENTS, isRaga } from '@swara/core';
import { useStore, type Notation } from '../state/store.js';
import { useT } from '../i18n/index.js';
import { depthPossible } from '../viz/depth/index.js';
import { Disclosure } from './Disclosure.js';

const NOTATIONS: readonly Notation[] = ['off', 'western', 'sargam'];

export function Controls(): React.JSX.Element {
  const s = useStore();
  const t = useT();
  const raga = isRaga(s.scale);
  const toggles = [
    ...(s.occasion
      ? [
          {
            id: 'greeting',
            checked: s.greeting,
            set: s.setGreeting,
            hint: t('controls.greetingTitle'),
          } as const,
        ]
      : []),
    {
      id: 'chords',
      checked: s.chords,
      set: s.setChords,
      hint: raga ? t('controls.chordsRaga') : '',
    },
    { id: 'drums', checked: s.drums, set: s.setDrums, hint: raga ? t('controls.drumsRaga') : '' },
    { id: 'harmony', checked: s.harmony, set: s.setHarmony, hint: '' },
    {
      id: 'structure',
      checked: s.structure,
      set: s.setStructure,
      hint: t('controls.structureTitle'),
    },
    { id: 'loop', checked: s.loop, set: s.setLoop, hint: '' },
    { id: 'haptics', checked: s.haptics, set: s.setHaptics, hint: t('controls.hapticsTitle') },
  ] as const;

  return (
    <Disclosure className="fine-tune" level={3} title={t('controls.summary')}>
      <section className="controls" aria-label={t('controls.region')}>
        <div className="control is-wide">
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
          {toggles.map(({ id, checked, set, hint }) => (
            <div key={id} className="toggle">
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  aria-describedby={hint ? `hint-${id}` : undefined}
                  onChange={(e) => set(e.target.checked)}
                />
                {t(`controls.${id}`)}
              </label>
              {hint && (
                <span id={`hint-${id}`} className="hint">
                  {hint}
                </span>
              )}
            </div>
          ))}
        </fieldset>

        {depthPossible() && (
          <div className="toggle">
            <label>
              <input
                type="checkbox"
                checked={s.depth}
                aria-describedby="hint-depth"
                onChange={(e) => s.setDepth(e.target.checked)}
              />
              {t('controls.depth')}
            </label>
            <span id="hint-depth" className="hint">
              {t('controls.depthTitle')}
            </span>
          </div>
        )}
      </section>
    </Disclosure>
  );
}
