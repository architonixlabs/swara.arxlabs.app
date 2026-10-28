/**
 * Swara app state (Zustand). Holds the text + all musical settings, derives the deterministic
 * `Score` from `@swara/core`, and tracks transient playback/UI state.
 */

import { create } from 'zustand';
import { CURATED, findPreset } from './presets.js';
import { addToLibrary, loadLibrary, removeFromLibrary, type SavedTune } from './library.js';
import { initialLang, rememberLang, type Lang } from '../i18n/lang.js';
import {
  buildSequence,
  buildArrangement,
  isRaga,
  findOccasion,
  type OccasionId,
  encodeTunePath,
  DEFAULT_SHARE,
  KEY_ROOTS,
  KEY_NAMES,
  DEFAULT_KEY,
  MAX_SWING,
  type ScaleName,
  type KeyName,
  type Instrument,
  type Score,
  type Sequence,
  type ShareState,
} from '@swara/core';

/** Non-text settings defaults — derived from core's DEFAULT_SHARE so the two never drift. */
const DEFAULT_SETTINGS = {
  scale: DEFAULT_SHARE.scale,
  key: DEFAULT_KEY,
  instrument: DEFAULT_SHARE.instrument,
  tempo: DEFAULT_SHARE.tempo,
  swingPercent: DEFAULT_SHARE.swingPercent,
  chords: DEFAULT_SHARE.chords,
  drums: DEFAULT_SHARE.drums,
  harmony: DEFAULT_SHARE.harmony,
  structure: DEFAULT_SHARE.structure,
  loop: DEFAULT_SHARE.loop,
} as const;

/** Ringtone lengths in seconds; 5 is a short alert/notification tone. */
export type RingtoneLength = 5 | 15 | 25 | 30;

/** How note names are shown: hidden, Western letters (C4) or Indian sargam (Sa Re Ga). */
export type Notation = 'off' | 'western' | 'sargam';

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
  /** Device-local: note-name display. Choosing a raga switches it on as sargam when off. */
  notation: Notation;
  /** Device-local: sound each new note while typing. */
  typingSound: boolean;
  /** Gift: the occasion this tune celebrates (shared; presentation only). */
  occasion: OccasionId | null;
  /** Gift: a short dedication (shared). */
  message: string;
  /** Device-local library ("My tunes"). */
  library: SavedTune[];
  /** Device-local UI language. */
  lang: Lang;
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
  setNotation: (notation: Notation) => void;
  setTypingSound: (on: boolean) => void;
  /** Choose an occasion (applying its vibe), or clear it with null. */
  setOccasion: (occasion: OccasionId | null) => void;
  setMessage: (message: string) => void;
  /** Save the current tune to My tunes (moves it to the top if already saved). */
  saveCurrent: () => void;
  removeSaved: (path: string) => void;
  setLang: (lang: Lang) => void;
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

const INITIAL_LANG = initialLang();
if (typeof document !== 'undefined') document.documentElement.lang = INITIAL_LANG;

/** A raga reads naturally in sargam: switch note names on (once) when they are hidden. */
function notationFor(scale: ScaleName, current: Notation): Notation {
  return current === 'off' && isRaga(scale) ? 'sargam' : current;
}

/** Pick a deterministic-enough element without Math.random at module load. */
function pick<T>(arr: readonly T[]): T {
  const i = Math.floor(Math.random() * arr.length) % arr.length;
  return arr[i]!;
}

export const useStore = create<SwaraState>((set, get) => ({
  // Begin with a real invitation, not a house-authored tune masquerading as the user's work.
  text: '',
  partnerText: '',
  ...DEFAULT_SETTINGS,
  // Sensory output should be explicitly chosen, never sprung on a first-time listener.
  haptics: false,
  notation: 'off',
  typingSound: false,
  occasion: null,
  message: '',
  library: loadLibrary(),
  lang: INITIAL_LANG,
  ringtoneLength: 25,

  playing: false,
  currentStep: null,
  currentPartnerStep: null,
  toast: null,

  setText: (text) => set({ text }),
  setPartnerText: (partnerText) => set({ partnerText }),
  setScale: (scale) => set((s) => ({ scale, notation: notationFor(scale, s.notation) })),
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
  setNotation: (notation) => set({ notation }),
  setTypingSound: (typingSound) => set({ typingSound }),
  setOccasion: (occasion) => {
    set({ occasion });
    if (occasion) get().applyPreset(findOccasion(occasion).vibe);
  },
  setMessage: (message) => set({ message }),
  saveCurrent: () => set((s) => ({ library: addToLibrary(s.library, selectShareState(s)) })),
  removeSaved: (path) => set((s) => ({ library: removeFromLibrary(s.library, path) })),
  setLang: (lang) => {
    rememberLang(lang);
    set({ lang });
  },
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
    set((s) => ({
      notation: notationFor(p.scale, s.notation),
      scale: p.scale,
      key: p.key,
      instrument: p.instrument,
      tempo: p.tempo,
      swingPercent: p.swingPercent,
      chords: p.chords,
      drums: p.drums,
      harmony: p.harmony,
      structure: p.structure,
    }));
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
    ...(state.occasion ? { occasion: state.occasion } : {}),
    ...(state.message.trim() ? { message: state.message.trim() } : {}),
  };
}

/**
 * The canonical share URL path — always a clean, readable, query-less `/t/…` path (no base64),
 * so links survive Facebook/WhatsApp. Default tunes are `/t/<text>`; custom settings append a
 * readable delta segment. Lossless and reversible (see `decodeTunePath`).
 */
export function selectShareTarget(state: SwaraState): string {
  return encodeTunePath(selectShareState(state));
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
    occasion: s.occasion ?? null,
    message: s.message ?? '',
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
