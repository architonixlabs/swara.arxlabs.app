/** Curated "vibe" chips — one tap applies a hand-tuned sound to your text. */

import { PRESETS } from '../state/presets.js';
import { useStore } from '../state/store.js';

const PRESET_DESCRIPTORS: Readonly<Record<string, string>> = {
  Moonlit: 'slow, shimmering bells',
  Sunrise: 'bright, buoyant marimba',
  'Lo-fi night': 'laid-back pluck with swing',
  'Music box': 'gentle, simple chimes',
  Cinematic: 'slow, spacious synth',
  Festival: 'fast, bright marimba and drums',
  'Raga dawn': 'morning raga on sitar and tabla',
  'Evening flute': 'Yaman on bansuri over a tanpura',
};

export function Presets(): React.JSX.Element {
  const s = useStore();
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
    <section className="presets" aria-label="Vibes">
      <span className="presets-label mono">Vibe · {activePreset?.name ?? 'Custom'}</span>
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
              <span aria-hidden="true">{p.emoji}</span> <span>{p.name}</span>{' '}
              <small className="mono">· {PRESET_DESCRIPTORS[p.name]}</small>
              {selected && <span aria-hidden="true"> ✓</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
