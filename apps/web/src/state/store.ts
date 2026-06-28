/**
 * Swara app state (Zustand). Holds the text + all musical settings, derives the deterministic
 * `Score` from `@swara/core`, and tracks transient playback/UI state.
 */

import { create } from 'zustand';
import {
  buildSequence,
  buildArrangement,
  KEY_ROOTS,
  DEFAULT_KEY,
  DEFAULT_SCALE,
  DEFAULT_INSTRUMENT,
  MAX_SWING,
  type ScaleName,
  type KeyName,
  type Instrument,
  type Score,
  type Sequence,
} from '@swara/core';

export type RingtoneLength = 15 | 25 | 30;

export interface SwaraState {
  // Inputs
  text: string;
  scale: ScaleName;
  key: KeyName;
  instrument: Instrument;
  tempo: number;
  /** Swing as the 0–36 percent UI value. */
  swingPercent: number;
  chords: boolean;
  drums: boolean;
  harmony: boolean;
  loop: boolean;
  ringtoneLength: RingtoneLength;

  // Transient UI
  playing: boolean;
  currentStep: number | null;
  toast: string | null;

  // Actions
  setText: (text: string) => void;
  setScale: (scale: ScaleName) => void;
  setKey: (key: KeyName) => void;
  setInstrument: (instrument: Instrument) => void;
  setTempo: (tempo: number) => void;
  setSwingPercent: (percent: number) => void;
  setChords: (on: boolean) => void;
  setDrums: (on: boolean) => void;
  setHarmony: (on: boolean) => void;
  setLoop: (on: boolean) => void;
  setRingtoneLength: (len: RingtoneLength) => void;
  setPlaying: (playing: boolean) => void;
  setCurrentStep: (step: number | null) => void;
  showToast: (msg: string | null) => void;
  surprise: () => void;
  randomName: () => void;
  hydrate: (partial: Partial<SwaraState>) => void;
}

const SURPRISES: ReadonlyArray<{ text: string; scale: ScaleName; key: KeyName }> = [
  { text: 'Architecting intelligent systems', scale: 'lydian', key: 'D' },
  { text: 'Moonlight over still water', scale: 'hirajoshi', key: 'A' },
  { text: 'Dawn breaks across the city', scale: 'major', key: 'C' },
  { text: 'A quiet rain on warm stone', scale: 'dorian', key: 'E' },
  { text: 'Stars fold into the deep', scale: 'pentatonic-minor', key: 'G' },
];

const NAMES: readonly string[] = [
  'Ram Chandra Samal',
  'Ada Lovelace',
  'Maya Angelou',
  'Kenji Nakamura',
  'Amara Okafor',
  'Soren Halvorsen',
  'Priya Anand',
  'Diego Marquez',
];

/** Pick a deterministic-enough element without Math.random at module load. */
function pick<T>(arr: readonly T[]): T {
  const i = Math.floor(Math.random() * arr.length) % arr.length;
  return arr[i]!;
}

export const useStore = create<SwaraState>((set) => ({
  text: 'Ram Chandra Samal',
  scale: DEFAULT_SCALE,
  key: DEFAULT_KEY,
  instrument: DEFAULT_INSTRUMENT,
  tempo: 96,
  swingPercent: 0,
  chords: true,
  drums: true,
  harmony: false,
  loop: false,
  ringtoneLength: 25,

  playing: false,
  currentStep: null,
  toast: null,

  setText: (text) => set({ text }),
  setScale: (scale) => set({ scale }),
  setKey: (key) => set({ key }),
  setInstrument: (instrument) => set({ instrument }),
  setTempo: (tempo) => set({ tempo: Math.min(220, Math.max(40, Math.round(tempo))) }),
  setSwingPercent: (percent) =>
    set({ swingPercent: Math.min(36, Math.max(0, Math.round(percent))) }),
  setChords: (chords) => set({ chords }),
  setDrums: (drums) => set({ drums }),
  setHarmony: (harmony) => set({ harmony }),
  setLoop: (loop) => set({ loop }),
  setRingtoneLength: (ringtoneLength) => set({ ringtoneLength }),
  setPlaying: (playing) => set({ playing }),
  setCurrentStep: (currentStep) => set({ currentStep }),
  showToast: (toast) => set({ toast }),
  surprise: () => {
    const s = pick(SURPRISES);
    set({ text: s.text, scale: s.scale, key: s.key });
  },
  randomName: () => set({ text: pick(NAMES) }),
  hydrate: (partial) => set(partial),
}));

/** Derive the current sequence from the input + key/scale. */
export function selectSequence(state: SwaraState): Sequence {
  return buildSequence(state.text, state.scale, KEY_ROOTS[state.key]);
}

/** Derive the deterministic Score from the full state. */
export function selectScore(state: SwaraState): Score {
  return buildArrangement(selectSequence(state), {
    tempo: state.tempo,
    swing: (state.swingPercent / 36) * MAX_SWING,
    instrument: state.instrument,
    chords: state.chords,
    drums: state.drums,
    harmony: state.harmony,
  });
}
