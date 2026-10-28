/**
 * Curated "vibes" — hand-tuned complete sounds that always land well. Curation = trust: a small,
 * intentional set, not an infinite knob-twiddle. A preset sets the *sound* (scale/key/instrument/
 * tempo/voices); your text stays. Surprise pairs a curated phrase with the vibe that suits it.
 */

import type { ScaleName, KeyName, Instrument } from '@swara/core';

export interface Preset {
  readonly name: string;
  readonly emoji: string;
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

export const PRESETS: readonly Preset[] = [
  {
    name: 'Moonlit',
    emoji: '🌙',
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
    emoji: '🌅',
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
    emoji: '🌃',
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
    emoji: '🎁',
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
    emoji: '🎬',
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
    emoji: '🎉',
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
    emoji: '🪔',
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
    emoji: '🌆',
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
