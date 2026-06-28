/** Curated "vibe" chips — one tap applies a hand-tuned sound to your text. */

import { PRESETS } from '../state/presets.js';
import { useStore } from '../state/store.js';

export function Presets(): React.JSX.Element {
  const applyPreset = useStore((s) => s.applyPreset);
  return (
    <section className="presets" aria-label="Vibes">
      <span className="presets-label mono" aria-hidden="true">
        vibe
      </span>
      <div className="chips">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            className="chip"
            onClick={() => applyPreset(p.name)}
            title={`${p.scale} · ${p.key} · ${p.instrument} · ${p.tempo} bpm`}
          >
            <span aria-hidden="true">{p.emoji}</span> {p.name}
          </button>
        ))}
      </div>
    </section>
  );
}
