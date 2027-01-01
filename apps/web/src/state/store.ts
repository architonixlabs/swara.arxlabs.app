/**
 * Swara app state (Zustand). Holds the text + all musical settings, derives the deterministic
 * `Score` from `@swara/core`, and tracks transient playback/UI state.
 */

import { create } from 'zustand';
import { CURATED, findActivePreset, findPreset, soundOf, type Sound } from './presets.js';
import { addToLibrary, loadLibrary, removeFromLibrary, type SavedTune } from './library.js';
import { initialLang, rememberLang, type Lang } from '../i18n/lang.js';
import { loadSender, rememberSender } from './sender.js';
import { initialDepth, rememberDepth } from '../viz/depth/index.js';
import type { VoiceClip } from '../audio/voice.js';
import {
  buildSequence,
  buildArrangement,
  buildGreeting,
  isRaga,
  findOccasion,
  type OccasionId,
  encodeTunePath,
  normalizeFrom,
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

/** One step back, offered where a button replaced something the person made. */
export interface Undo {
  /** 'words': Surprise me or Random name replaced typed words. 'sound': an occasion replaced a fine-tuned sound. */
  readonly kind: 'words' | 'sound';
  readonly restore: Partial<Sound> & { text?: string };
}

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
  /** Device-local: draw the flower in depth, with light, fog and reflections (ADR-0016). */
  depth: boolean;
  /** Device-local: note-name display. Choosing a raga switches it on as sargam when off. */
  notation: Notation;
  /** Device-local: sound each new note while typing. */
  typingSound: boolean;
  /** The occasion this tune celebrates (shared): it chooses the scene, the title and the wish. */
  occasion: OccasionId | null;
  /** With an occasion, play the full greeting. False on links made before greetings existed. */
  greeting: boolean;
  /** A spoken wish for the video. Kept in memory only: never stored and never in a link. */
  voice: VoiceClip | null;
  /** Gift: a short dedication (shared). */
  message: string;
  /** The name carried in the link: the sender's own, or, on a link just opened, who sent it. */
  from: string;
  /** Who sent the link this visit arrived from ('' when it is not from a named person). */
  sentBy: string;
  /** Device-local: put the tune's shape or the duet's fit into the message that is sent. */
  tellReading: boolean;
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
  /** Spoken by screen readers through the same status line as the toast, but not shown. */
  announcement: string;
  undo: Undo | null;
  /** The words came from Surprise me or Random name, not from the person. */
  generated: boolean;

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
  setDepth: (on: boolean) => void;
  setNotation: (notation: Notation) => void;
  setTypingSound: (on: boolean) => void;
  /** Choose an occasion (applying its vibe), or clear it with null. */
  setOccasion: (occasion: OccasionId | null) => void;
  setGreeting: (on: boolean) => void;
  setVoice: (voice: VoiceClip | null) => void;
  setMessage: (message: string) => void;
  /** Set the sender's own name, and remember it on this device. */
  setFrom: (from: string) => void;
  setTellReading: (on: boolean) => void;
  /** Save the current tune to My tunes (moves it to the top if already saved); false if refused. */
  saveCurrent: () => boolean;
  removeSaved: (path: string) => void;
  setLang: (lang: Lang) => void;
  setRingtoneLength: (len: RingtoneLength) => void;
  setPlaying: (playing: boolean) => void;
  setCurrentStep: (step: number | null) => void;
  setCurrentPartnerStep: (step: number | null) => void;
  showToast: (msg: string | null) => void;
  announce: (msg: string) => void;
  undoLast: () => void;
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

/** A change to the sound by hand makes "undo the sound" stale; undoing words still makes sense. */
function withoutSoundUndo(s: SwaraState): Undo | null {
  return s.undo?.kind === 'sound' ? null : s.undo;
}

/** The way back to typed words, kept through several presses of Surprise me and Random name. */
function wordsUndo(s: SwaraState, sound: Partial<Sound>): Undo | null {
  if (s.undo?.kind === 'words') {
    return { kind: 'words', restore: { ...sound, ...s.undo.restore } };
  }
  if (s.generated || !s.text.trim()) return null;
  return { kind: 'words', restore: { ...sound, text: s.text } };
}

export const useStore = create<SwaraState>((set, get) => ({
  // Begin with a real invitation, not a house-authored tune masquerading as the user's work.
  text: '',
  partnerText: '',
  ...DEFAULT_SETTINGS,
  // Sensory output should be explicitly chosen, never sprung on a first-time listener.
  haptics: false,
  depth: initialDepth(),
  notation: 'off',
  typingSound: false,
  occasion: null,
  greeting: false,
  voice: null,
  message: '',
  from: loadSender(),
  sentBy: '',
  tellReading: true,
  library: loadLibrary(),
  lang: INITIAL_LANG,
  ringtoneLength: 25,

  playing: false,
  currentStep: null,
  currentPartnerStep: null,
  toast: null,
  announcement: '',
  undo: null,
  generated: false,

  setText: (text) =>
    set((s) => ({ text, generated: false, undo: s.undo?.kind === 'words' ? null : s.undo })),
  setPartnerText: (partnerText) => set({ partnerText }),
  setScale: (scale) =>
    set((s) => ({ scale, notation: notationFor(scale, s.notation), undo: withoutSoundUndo(s) })),
  setKey: (key) => set((s) => ({ key, undo: withoutSoundUndo(s) })),
  setInstrument: (instrument) => set((s) => ({ instrument, undo: withoutSoundUndo(s) })),
  setTempo: (tempo) =>
    set((s) => ({
      tempo: Math.min(220, Math.max(40, Math.round(tempo))),
      undo: withoutSoundUndo(s),
    })),
  setSwingPercent: (percent) =>
    set((s) => ({
      swingPercent: Math.min(36, Math.max(0, Math.round(percent))),
      undo: withoutSoundUndo(s),
    })),
  setChords: (chords) => set((s) => ({ chords, undo: withoutSoundUndo(s) })),
  setDrums: (drums) => set((s) => ({ drums, undo: withoutSoundUndo(s) })),
  setHarmony: (harmony) => set((s) => ({ harmony, undo: withoutSoundUndo(s) })),
  setStructure: (structure) => set((s) => ({ structure, undo: withoutSoundUndo(s) })),
  setLoop: (loop) => set({ loop }),
  setHaptics: (haptics) => set({ haptics }),
  setDepth: (depth) => {
    rememberDepth(depth);
    set({ depth });
  },
  setNotation: (notation) => set({ notation }),
  setTypingSound: (typingSound) => set({ typingSound }),
  setOccasion: (occasion) => {
    const before = get();
    set({ occasion, greeting: occasion !== null });
    if (!occasion) {
      set({ voice: null });
      return;
    }
    before.applyPreset(findOccasion(occasion).vibe);
    // The occasion picks a vibe: offer the way back if that replaced a sound tuned by hand.
    // Typed words that Surprise me or Random name replaced keep their own way back.
    const custom = findActivePreset(before) ? {} : soundOf(before);
    if (before.undo?.kind === 'words') {
      set({ undo: { kind: 'words', restore: { ...custom, ...before.undo.restore } } });
    } else if (before.undo) set({ undo: before.undo });
    else if (!findActivePreset(before)) set({ undo: { kind: 'sound', restore: custom } });
  },
  setGreeting: (greeting) => set({ greeting }),
  setVoice: (voice) => set({ voice }),
  setMessage: (message) => set({ message }),
  setFrom: (from) => {
    // Typing keeps its spaces; the link and the saved copy get the tidy form.
    rememberSender(normalizeFrom(from));
    set({ from: from.slice(0, 40) });
  },
  setTellReading: (tellReading) => set({ tellReading }),
  saveCurrent: () => {
    const library = addToLibrary(get().library, selectTuneState(get()));
    if (library) set({ library });
    return library !== null;
  },
  removeSaved: (path) => set((s) => ({ library: removeFromLibrary(s.library, path) })),
  setLang: (lang) => {
    rememberLang(lang);
    set({ lang });
  },
  setRingtoneLength: (ringtoneLength) => set({ ringtoneLength }),
  setPlaying: (playing) => set({ playing }),
  setCurrentStep: (currentStep) => set({ currentStep }),
  setCurrentPartnerStep: (currentPartnerStep) => set({ currentPartnerStep }),
  showToast: (toast) => set({ toast, announcement: '' }),
  announce: (announcement) => set({ announcement }),
  undoLast: () => set((s) => (s.undo ? { ...s.undo.restore, undo: null, generated: false } : {})),
  surprise: () => {
    const c = pick(CURATED);
    const p = findPreset(c.preset);
    set((s) => ({
      undo: wordsUndo(s, soundOf(s)),
      generated: true,
      text: c.text,
      ...(p ? soundOf(p) : {}),
    }));
  },
  randomName: () =>
    set((s) => ({
      undo: wordsUndo(s, {}),
      generated: true,
      text: pick(NAMES.filter((n) => n !== s.text)),
    })),
  applyPreset: (name) => {
    const p = findPreset(name);
    if (!p) return;
    set((s) => ({
      notation: notationFor(p.scale, s.notation),
      ...soundOf(p),
      undo: withoutSoundUndo(s),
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
    ...(state.occasion && state.greeting ? { greeting: true as const } : {}),
    ...(state.message.trim() ? { message: state.message.trim() } : {}),
    ...(normalizeFrom(state.from) ? { from: normalizeFrom(state.from) } : {}),
  };
}

/** The tune alone, without who sent it: what My tunes keeps. */
export function selectTuneState(state: SwaraState): ShareState {
  const tune = { ...selectShareState(state) };
  delete tune.from;
  return tune;
}

/** The path My tunes knows this tune by. */
export function selectTunePath(state: SwaraState): string {
  return encodeTunePath(selectTuneState(state));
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
    greeting: s.greeting ?? false,
    voice: null,
    message: s.message ?? '',
    // A link without a name keeps the sender's own remembered name for what they send next.
    from: s.from ?? useStore.getState().from,
    sentBy: s.from ?? '',
    undo: null,
    generated: false,
  });
}

/** Derive the deterministic Score from the full state (with the duet partner when present). */
export function selectScore(state: SwaraState): Score {
  const lead = selectSequence(state);
  const partner = selectPartnerSequence(state);
  const settings = {
    tempo: state.tempo,
    swing: (state.swingPercent / 36) * MAX_SWING,
    instrument: state.instrument,
    chords: state.chords,
    drums: state.drums,
    harmony: state.harmony,
    structure: state.structure,
  };
  return state.occasion && state.greeting
    ? buildGreeting(lead, settings, state.occasion, partner)
    : buildArrangement(lead, settings, partner);
}
