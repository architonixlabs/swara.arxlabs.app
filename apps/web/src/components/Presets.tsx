/** Curated "vibe" chips — one tap applies a hand-tuned sound to your text. */

import { PRESETS } from '../state/presets.js';
import { useStore } from '../state/store.js';
import { useT, type MessageKey } from '../i18n/index.js';

export function Presets(): React.JSX.Element {
  const s = useStore();
  const t = useT();
  const activePreset = PRESETS.find(
    (p) =>
      p.scale === s.scale &&
      p.key === s.key &&
      p.instrument === s.instrument &&
      p.tempo === s.tempo &&
      p.swingPercent === s.swingPercent &&
      p.chords === s.chords &&
      p.drums === s.drums &&
      p.harmony === s.harmony &&
      p.structure === s.structure,
  );

  return (
    <section className="presets" aria-label={t('presets.region')}>
      <span className="presets-label mono">
        {t('presets.label', {
          name: activePreset ? t(`preset.${activePreset.name}` as MessageKey) : t('presets.custom'),
        })}
      </span>
      <div className="chips">
        {PRESETS.map((p) => {
          const selected = p === activePreset;
          return (
            <button
              key={p.name}
              type="button"
              className={`chip${selected ? ' is-selected' : ''}`}
              aria-pressed={selected}
              onClick={() => s.applyPreset(p.name)}
            >
              <span aria-hidden="true">{p.emoji}</span>{' '}
              <span>{t(`preset.${p.name}` as MessageKey)}</span>{' '}
              <small className="mono">· {t(`presetDesc.${p.name}` as MessageKey)}</small>
              {selected && <span aria-hidden="true"> ✓</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
