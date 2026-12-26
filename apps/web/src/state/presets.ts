/**
 * Curated "vibes" — hand-tuned complete sounds that always land well. Curation = trust: a small,
 * intentional set, not an infinite knob-twiddle. A preset sets the *sound* (scale/key/instrument/
 * tempo/voices); your text stays. Surprise pairs a curated phrase with the vibe that suits it.
 */

import {
  DEFAULT_KEY,
  DEFAULT_SHARE,
  type ScaleName,
  type KeyName,
  type Instrument,
} from '@swara/core';

export interface Preset {
  readonly name: string;
  readonly scale: ScaleName;
  readonly key: KeyName;
  readonly instrument: Instrument;
  readonly tempo: number;
  readonly swingPercent: number;
  readonly chords: boolean;
  readonly drums: boolean;
  readonly harmony: boolean;
  readonly structure: boolean;
}

/** The sound every visit starts with. */
export const CLASSIC = 'Swara classic';

export const PRESETS: readonly Preset[] = [
  {
    name: CLASSIC,
    scale: DEFAULT_SHARE.scale,
    key: DEFAULT_KEY,
    instrument: DEFAULT_SHARE.instrument,
    tempo: DEFAULT_SHARE.tempo,
    swingPercent: DEFAULT_SHARE.swingPercent,
    chords: DEFAULT_SHARE.chords,
    drums: DEFAULT_SHARE.drums,
    harmony: DEFAULT_SHARE.harmony,
    structure: DEFAULT_SHARE.structure,
  },
  {
    name: 'Moonlit',
    scale: 'hirajoshi',
    key: 'A',
    instrument: 'bells',
    tempo: 76,
    swingPercent: 0,
    chords: true,
    drums: false,
    harmony: true,
    structure: true,
  },
  {
    name: 'Sunrise',
    scale: 'lydian',
    key: 'D',
    instrument: 'marimba',
    tempo: 104,
    swingPercent: 8,
    chords: true,
    drums: true,
    harmony: false,
    structure: true,
  },
  {
    name: 'Lo-fi night',
    scale: 'minor',
    key: 'E',
    instrument: 'pluck',
    tempo: 82,
    swingPercent: 25,
    chords: true,
    drums: true,
    harmony: false,
    structure: true,
  },
  {
    name: 'Music box',
    scale: 'pentatonic-major',
    key: 'C',
    instrument: 'musicbox',
    tempo: 92,
    swingPercent: 0,
    chords: false,
    drums: false,
    harmony: true,
    structure: true,
  },
  {
    name: 'Cinematic',
    scale: 'dorian',
    key: 'D',
    instrument: 'pad',
    tempo: 70,
    swingPercent: 0,
    chords: true,
    drums: false,
    harmony: true,
    structure: true,
  },
  {
    name: 'Festival',
    scale: 'pentatonic-major',
    key: 'G',
    instrument: 'marimba',
    tempo: 126,
    swingPercent: 16,
    chords: true,
    drums: true,
    harmony: false,
    structure: true,
  },
  // Ragas (LOOP 18): the "Chords" voice becomes a tanpura drone and "Drums" a tabla theka.
  {
    name: 'Raga dawn',
    scale: 'bhairav',
    key: 'C#',
    instrument: 'sitar',
    tempo: 76,
    swingPercent: 0,
    chords: true,
    drums: true,
    harmony: false,
    structure: true,
  },
  {
    name: 'Evening flute',
    scale: 'yaman',
    key: 'E',
    instrument: 'bansuri',
    tempo: 84,
    swingPercent: 0,
    chords: true,
    drums: true,
    harmony: false,
    structure: true,
  },
  // Ragas by their hour and season (LOOP 27): the good-night and Holi occasions use these.
  {
    name: 'Night raga',
    scale: 'malkauns',
    key: 'C',
    instrument: 'bansuri',
    tempo: 66,
    swingPercent: 0,
    chords: true,
    drums: false,
    harmony: false,
    structure: true,
  },
  {
    name: 'Spring raga',
    scale: 'kafi',
    key: 'D',
    instrument: 'sitar',
    tempo: 112,
    swingPercent: 0,
    chords: true,
    drums: true,
    harmony: false,
    structure: true,
  },
];

/** Surprise pairs a beautiful phrase with the preset that suits it. */
export const CURATED: ReadonlyArray<{ text: string; preset: string }> = [
  { text: 'Moonlight spills across the quiet sea', preset: 'Moonlit' },
  { text: 'Dawn breaks gently over the hills', preset: 'Sunrise' },
  { text: 'A quiet rain on warm stone', preset: 'Lo-fi night' },
  { text: 'Every name becomes a melody', preset: 'Music box' },
  { text: 'Stars fold slowly into the deep', preset: 'Cinematic' },
  { text: 'Dance until the morning light', preset: 'Festival' },
  { text: 'सुबह की पहली किरण', preset: 'Raga dawn' },
  { text: 'Lamps glow along the evening river', preset: 'Evening flute' },
];

export function findPreset(name: string): Preset | undefined {
  return PRESETS.find((p) => p.name === name);
}

/** The sound settings a preset controls, without its name. */
export type Sound = Omit<Preset, 'name'>;

export function soundOf(s: Sound): Sound {
  const { scale, key, instrument, tempo, swingPercent, chords, drums, harmony, structure } = s;
  return { scale, key, instrument, tempo, swingPercent, chords, drums, harmony, structure };
}

/** The vibe the current settings match exactly, or undefined when they were fine-tuned. */
export function findActivePreset(s: Sound): Preset | undefined {
  const keys = Object.keys(soundOf(s)) as (keyof Sound)[];
  return PRESETS.find((p) => keys.every((k) => p[k] === s[k]));
}
