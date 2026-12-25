/** The nine vibes as chips. One tap applies a hand-tuned sound; your words stay. */

import { findActivePreset, PRESETS } from '../state/presets.js';
import { useStore } from '../state/store.js';
import { useT, type MessageKey } from '../i18n/index.js';
import { flowerPalette } from '../viz/portrait.js';
import { Icon } from './Icon.js';

export function Presets(): React.JSX.Element {
  const s = useStore();
  const t = useT();
  const active = findActivePreset(s);

  return (
    <>
      <div className="chips" role="group" aria-label={t('presets.region')}>
        {PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            className="chip"
            aria-pressed={p === active}
            aria-describedby={p === active ? 'vibe-note' : undefined}
            onClick={() => s.applyPreset(p.name)}
          >
            <span className="petal-dots" aria-hidden="true">
              {flowerPalette(p.scale, p.instrument)
                .petals.slice(0, 3)
                .map((color) => (
                  <span key={color} style={{ background: color }} />
                ))}
            </span>
            {t(`preset.${p.name}` as MessageKey)}
            {p === active && <Icon name="check" size={16} />}
          </button>
        ))}
        {!active && (
          <span className="chip is-custom">
            {t('presets.custom')}
            <Icon name="check" size={16} />
          </span>
        )}
      </div>
      <p id="vibe-note" className="hint">
        {active ? t(`presetDesc.${active.name}` as MessageKey) : t('presets.customDesc')}{' '}
        {t('presets.dots')}
      </p>
    </>
  );
}
