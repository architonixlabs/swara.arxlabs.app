/**
 * Swara app state (Zustand). Holds the text + all musical settings, derives the deterministic
 * `Score` from `@swara/core`, and tracks transient playback/UI state.
 */

import { create } from 'zustand';
import { CURATED, findPreset } from './presets.js';
import {
  buildSequence,
  buildArrangement,
  encodeShareHash,
  encodeTextPath,
  KEY_ROOTS,
  KEY_NAMES,
  DEFAULT_KEY,
  DEFAULT_SCALE,
  DEFAULT_INSTRUMENT,
  MAX_SWING,
  type ScaleName,
  type KeyName,
  type Instrument,
  type Score,
  type Sequence,
  type ShareState,
} from '@swara/core';

/** Non-text settings defaults — single source of truth for the initial state and the share form. */
const DEFAULT_SETTINGS = {
  scale: DEFAULT_SCALE,
  key: DEFAULT_KEY,
  instrument: DEFAULT_INSTRUMENT,
  tempo: 96,
  swingPercent: 0,
  chords: true,
  drums: true,
  harmony: false,
  structure: true,
  loop: false,
} as const;

export type RingtoneLength = 15 | 25 | 30;

export interface SwaraState {
  // Inputs
  text: string;
  /** Optional second name — when set, its melody interweaves as a duet. */
  partnerText: string;
  scale: ScaleName;
  key: KeyName;
  instrument: Instrument;
  tempo: number;
  /** Swing as the 0–36 percent UI value. */
  swingPercent: number;
  chords: boolean;
  drums: boolean;
  harmony: boolean;
  structure: boolean;
  loop: boolean;
  /** Device-local: pulse a light haptic on each note (not part of the shared tune). */
  haptics: boolean;
  ringtoneLength: RingtoneLength;

  // Transient UI
  playing: boolean;
  currentStep: number | null;
  /** Active step of the duet partner voice (for in-sync highlighting). */
  currentPartnerStep: number | null;
  toast: string | null;

  // Actions
  setText: (text: string) => void;
  setPartnerText: (text: string) => void;
  setScale: (scale: ScaleName) => void;
  setKey: (key: KeyName) => void;
  setInstrument: (instrument: Instrument) => void;
  setTempo: (tempo: number) => void;
  setSwingPercent: (percent: number) => void;
  setChords: (on: boolean) => void;
  setDrums: (on: boolean) => void;
  setHarmony: (on: boolean) => void;
  setStructure: (on: boolean) => void;
  setLoop: (on: boolean) => void;
  setHaptics: (on: boolean) => void;
  setRingtoneLength: (len: RingtoneLength) => void;
  setPlaying: (playing: boolean) => void;
  setCurrentStep: (step: number | null) => void;
  setCurrentPartnerStep: (step: number | null) => void;
  showToast: (msg: string | null) => void;
  surprise: () => void;
  randomName: () => void;
  /** Apply a curated "vibe" preset (sets the sound; keeps your text). */
  applyPreset: (name: string) => void;
  hydrate: (partial: Partial<SwaraState>) => void;
}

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
  // Default chosen by scripts/pick-melody.mjs — resolves to the tonic with a singable arc.
  text: 'Moonlight spills across the quiet sea',
  partnerText: '',
  ...DEFAULT_SETTINGS,
  haptics: true,
  ringtoneLength: 25,

  playing: false,
  currentStep: null,
  currentPartnerStep: null,
  toast: null,

  setText: (text) => set({ text }),
  setPartnerText: (partnerText) => set({ partnerText }),
  setScale: (scale) => set({ scale }),
  setKey: (key) => set({ key }),
  setInstrument: (instrument) => set({ instrument }),
  setTempo: (tempo) => set({ tempo: Math.min(220, Math.max(40, Math.round(tempo))) }),
  setSwingPercent: (percent) =>
    set({ swingPercent: Math.min(36, Math.max(0, Math.round(percent))) }),
  setChords: (chords) => set({ chords }),
  setDrums: (drums) => set({ drums }),
  setHarmony: (harmony) => set({ harmony }),
  setStructure: (structure) => set({ structure }),
  setLoop: (loop) => set({ loop }),
  setHaptics: (haptics) => set({ haptics }),
  setRingtoneLength: (ringtoneLength) => set({ ringtoneLength }),
  setPlaying: (playing) => set({ playing }),
  setCurrentStep: (currentStep) => set({ currentStep }),
  setCurrentPartnerStep: (currentPartnerStep) => set({ currentPartnerStep }),
  showToast: (toast) => set({ toast }),
  surprise: () => {
    const c = pick(CURATED);
    const p = findPreset(c.preset);
    set({
      text: c.text,
      ...(p
        ? {
            scale: p.scale,
            key: p.key,
            instrument: p.instrument,
            tempo: p.tempo,
            swingPercent: p.swingPercent,
            chords: p.chords,
            drums: p.drums,
            harmony: p.harmony,
            structure: p.structure,
          }
        : {}),
    });
  },
  randomName: () => set({ text: pick(NAMES) }),
  applyPreset: (name) => {
    const p = findPreset(name);
    if (!p) return;
    set({
      scale: p.scale,
      key: p.key,
      instrument: p.instrument,
      tempo: p.tempo,
      swingPercent: p.swingPercent,
      chords: p.chords,
      drums: p.drums,
      harmony: p.harmony,
      structure: p.structure,
    });
  },
  hydrate: (partial) => set(partial),
}));

/** Derive the current sequence from the input + key/scale. */
export function selectSequence(state: SwaraState): Sequence {
  return buildSequence(state.text, state.scale, KEY_ROOTS[state.key]);
}

/** The duet partner's sequence, or undefined when no second name is set. */
export function selectPartnerSequence(state: SwaraState): Sequence | undefined {
  const partner = state.partnerText.trim();
  if (!partner) return undefined;
  return buildSequence(partner, state.scale, KEY_ROOTS[state.key]);
}

/** Map a root MIDI note back to its key name (falls back to the default key). */
function keyForRoot(root: number): KeyName {
  return KEY_NAMES.find((k) => KEY_ROOTS[k] === root) ?? DEFAULT_KEY;
}

/** The current shareable tune state (root MIDI + swing percent). */
export function selectShareState(state: SwaraState): ShareState {
  return {
    text: state.text,
    partnerText: state.partnerText,
    scale: state.scale,
    root: KEY_ROOTS[state.key],
    tempo: state.tempo,
    instrument: state.instrument,
    chords: state.chords,
    drums: state.drums,
    harmony: state.harmony,
    loop: state.loop,
    swingPercent: state.swingPercent,
    structure: state.structure,
  };
}

/** True when every non-text setting is at its default — so the tune is shareable as a clean path. */
function isDefaultSettings(s: SwaraState): boolean {
  return (
    s.scale === DEFAULT_SETTINGS.scale &&
    s.key === DEFAULT_SETTINGS.key &&
    s.instrument === DEFAULT_SETTINGS.instrument &&
    s.tempo === DEFAULT_SETTINGS.tempo &&
    s.swingPercent === DEFAULT_SETTINGS.swingPercent &&
    s.chords === DEFAULT_SETTINGS.chords &&
    s.drums === DEFAULT_SETTINGS.drums &&
    s.harmony === DEFAULT_SETTINGS.harmony &&
    s.structure === DEFAULT_SETTINGS.structure &&
    s.loop === DEFAULT_SETTINGS.loop
  );
}

/**
 * The canonical share URL suffix (path + optional query). Default settings → a clean, FB-safe
 * `/t/<text>` path (no query string); any tweaked setting → the full-fidelity `?s=…` link.
 */
export function selectShareTarget(state: SwaraState): string {
  if (isDefaultSettings(state)) return encodeTextPath(state.text, state.partnerText);
  return encodeShareHash(selectShareState(state));
}

/** Apply a decoded ShareState into the store (used when hydrating from a deep link). */
export function applyShareState(s: ShareState): void {
  useStore.getState().hydrate({
    text: s.text,
    partnerText: s.partnerText,
    scale: s.scale,
    key: keyForRoot(s.root),
    tempo: s.tempo,
    instrument: s.instrument,
    chords: s.chords,
    drums: s.drums,
    harmony: s.harmony,
    loop: s.loop,
    swingPercent: s.swingPercent,
    structure: s.structure,
  });
}

/** Derive the deterministic Score from the full state (with the duet partner when present). */
export function selectScore(state: SwaraState): Score {
  return buildArrangement(
    selectSequence(state),
    {
      tempo: state.tempo,
      swing: (state.swingPercent / 36) * MAX_SWING,
      instrument: state.instrument,
      chords: state.chords,
      drums: state.drums,
      harmony: state.harmony,
      structure: state.structure,
    },
    selectPartnerSequence(state),
  );
}
