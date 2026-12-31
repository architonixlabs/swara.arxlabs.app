/**
 * Greeting — a complete little piece built around a name: an opening, the name's own tune, a melody
 * for the occasion, the name again with everyone playing, and a landing (ADR-0015).
 *
 * Pure and deterministic like {@link buildArrangement}, which still makes every plain tune. The
 * name's notes, their order and their lengths are never changed here; only what plays around them.
 */

import {
  buildArrangement,
  CHORD_GAIN,
  HARMONY_GAIN,
  MAJOR_CHORDS,
  MEASURE_UNITS,
  MINOR_CHORDS,
  RESOLVE_UNITS,
  TANPURA_GAIN,
  unitDuration,
  type ArrangementSettings,
  type Instrument,
  type Score,
  type ScoreEvent,
  type ScoreSection,
} from './arrangement.js';
import type { OccasionId } from './occasion.js';
import type { NoteStep, Sequence } from './sequence.js';
import { SCALES, midiToFreq, type ScaleName } from './theory.js';

/** A note of an occasion's melody: a step of the scale (0 = Sa, may pass the octave) and its units. */
type HookNote = readonly [step: number, units: number];

/**
 * Each melody is sixteen units (two measures) and ends on Sa. Steps are written for a five-note
 * scale (Sa Re Ga Pa Dha) and for a seven-note one, so a melody keeps its outline in either.
 */
interface Hook {
  readonly five: readonly HookNote[];
  readonly seven: readonly HookNote[];
}

/** Original melodies, written for Swara. The New Year one speaks the rhythm of "Hap-py New Year". */
const HOOKS = {
  newyear: {
    five: [
      [3, 1],
      [3, 1],
      [4, 2],
      [5, 4],
      [4, 1],
      [3, 1],
      [2, 2],
      [1, 1],
      [2, 1],
      [0, 2],
    ],
    seven: [
      [4, 1],
      [4, 1],
      [5, 2],
      [7, 4],
      [5, 1],
      [4, 1],
      [2, 2],
      [1, 1],
      [2, 1],
      [0, 2],
    ],
  },
  birthday: {
    five: [
      [0, 1],
      [2, 1],
      [3, 1],
      [5, 1],
      [4, 2],
      [3, 2],
      [2, 1],
      [3, 1],
      [4, 1],
      [2, 1],
      [0, 4],
    ],
    seven: [
      [0, 1],
      [2, 1],
      [4, 1],
      [7, 1],
      [5, 2],
      [4, 2],
      [2, 1],
      [4, 1],
      [5, 1],
      [2, 1],
      [0, 4],
    ],
  },
  lamps: {
    five: [
      [0, 2],
      [1, 1],
      [2, 1],
      [3, 2],
      [2, 2],
      [4, 1],
      [3, 1],
      [2, 1],
      [1, 1],
      [0, 4],
    ],
    seven: [
      [0, 2],
      [1, 1],
      [2, 1],
      [4, 2],
      [3, 2],
      [5, 1],
      [4, 1],
      [2, 1],
      [1, 1],
      [0, 4],
    ],
  },
  kites: {
    five: [
      [2, 1],
      [3, 1],
      [5, 1],
      [6, 1],
      [5, 2],
      [3, 2],
      [4, 1],
      [5, 1],
      [3, 1],
      [1, 1],
      [0, 4],
    ],
    seven: [
      [2, 1],
      [4, 1],
      [7, 1],
      [8, 1],
      [7, 2],
      [4, 2],
      [5, 1],
      [6, 1],
      [4, 1],
      [1, 1],
      [0, 4],
    ],
  },
  snow: {
    five: [
      [5, 2],
      [3, 1],
      [4, 1],
      [2, 2],
      [3, 2],
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 1],
      [0, 4],
    ],
    seven: [
      [7, 2],
      [4, 1],
      [5, 1],
      [2, 2],
      [4, 2],
      [1, 1],
      [2, 1],
      [4, 1],
      [1, 1],
      [0, 4],
    ],
  },
  colours: {
    five: [
      [3, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [3, 1],
      [2, 1],
      [1, 2],
      [2, 1],
      [1, 1],
      [0, 1],
      [1, 1],
      [0, 4],
    ],
    seven: [
      [4, 1],
      [3, 1],
      [4, 1],
      [5, 1],
      [4, 1],
      [3, 1],
      [2, 2],
      [3, 1],
      [2, 1],
      [1, 1],
      [2, 1],
      [0, 4],
    ],
  },
  moon: {
    five: [
      [2, 3],
      [3, 1],
      [4, 2],
      [3, 2],
      [2, 2],
      [1, 2],
      [0, 4],
    ],
    seven: [
      [2, 3],
      [3, 1],
      [4, 2],
      [6, 2],
      [4, 2],
      [2, 2],
      [0, 4],
    ],
  },
  heart: {
    five: [
      [0, 2],
      [3, 2],
      [2, 3],
      [1, 1],
      [2, 2],
      [1, 2],
      [0, 4],
    ],
    seven: [
      [0, 2],
      [4, 2],
      [3, 3],
      [2, 1],
      [3, 2],
      [1, 2],
      [0, 4],
    ],
  },
  bright: {
    five: [
      [0, 1],
      [1, 1],
      [2, 2],
      [3, 2],
      [5, 2],
      [4, 2],
      [2, 2],
      [0, 4],
    ],
    seven: [
      [0, 1],
      [1, 1],
      [2, 2],
      [4, 2],
      [7, 2],
      [5, 2],
      [2, 2],
      [0, 4],
    ],
  },
} as const satisfies Readonly<Record<string, Hook>>;

type HookName = keyof typeof HOOKS;

const HOOK_OF: Readonly<Record<OccasionId, HookName>> = {
  newyear: 'newyear',
  birthday: 'birthday',
  diwali: 'lamps',
  rathyatra: 'lamps',
  goodmorning: 'lamps',
  sankranti: 'kites',
  christmas: 'snow',
  newbaby: 'snow',
  holi: 'colours',
  eid: 'moon',
  goodnight: 'moon',
  missyou: 'moon',
  love: 'heart',
  anniversary: 'heart',
  wedding: 'heart',
  rakhi: 'heart',
  sorry: 'heart',
  congrats: 'bright',
  thanks: 'bright',
  getwell: 'bright',
  goodluck: 'bright',
  friend: 'bright',
};

/** Names longer than this many measures keep their plain tune: a greeting around them would drag. */
export const MAX_GREETING_MEASURES = 4;
/** From this tempo a measure is short enough for the full form; slower greetings leave parts out. */
const FULL_FORM_TEMPO = 100;

const HOOK_GAIN = 0.92;
const INTRO_GAIN = 0.55;
/** The bells that double the name an octave up when it returns. */
const DOUBLE_GAIN = 0.26;

/**
 * Mix level per lead instrument, measured so that the loudest greeting stays inside the limiter's
 * curve. At full level the stacked bells reach 3.5 times its range and are cut off flat.
 */
const LEVEL: Readonly<Record<Instrument, number>> = {
  musicbox: 0.25,
  pluck: 0.28,
  marimba: 0.28,
  bells: 0.25,
  pad: 0.25,
  sitar: 0.45,
  bansuri: 0.48,
  tanpura: 0.45,
};

/** A scale step as semitones above the root; steps past the scale's length climb into the next octave. */
function semitones(scale: ScaleName, step: number): number {
  const semis = SCALES[scale].semitones;
  return semis[step % semis.length]! + 12 * Math.floor(step / semis.length);
}

/** True when the tune can carry a greeting: something to sing, and not too long. */
export function canGreet(lead: Sequence, partner?: Sequence): boolean {
  const units = Math.max(lead.totalUnits, partner?.totalUnits ?? 0);
  return (
    lead.steps.some((s) => s.kind === 'note') && units <= MAX_GREETING_MEASURES * MEASURE_UNITS
  );
}

/** Build the greeting for a name and an occasion. Falls back to the plain tune when it cannot. */
export function buildGreeting(
  lead: Sequence,
  settings: ArrangementSettings,
  occasion: OccasionId,
  partner?: Sequence,
): Score {
  if (!canGreet(lead, partner)) return buildArrangement(lead, settings, partner);

  const { scale, root } = lead;
  const unit = unitDuration(settings.tempo);
  const bar = MEASURE_UNITS * unit;
  const raga = SCALES[scale].raga;
  const chordSet = SCALES[scale].minor ? MINOR_CHORDS : MAJOR_CHORDS;
  const bells: Instrument = raga ? 'bansuri' : 'bells';
  const seven = SCALES[scale].semitones.length > 5;
  const units = Math.max(lead.totalUnits, partner?.totalUnits ?? 0);
  const nameBars = Math.ceil(units / MEASURE_UNITS);
  const full = settings.tempo >= FULL_FORM_TEMPO && nameBars <= 2;
  // A one-measure name is said twice where there is room, so it is remembered.
  const says = full && nameBars === 1 ? 2 : 1;
  // A long name at a slow tempo is sung once, so that the greeting stays short enough to hear out.
  const once = !full && nameBars > 2;

  const events: ScoreEvent[] = [];
  const sections: ScoreSection[] = [];
  let at = 0;

  const flat = (over: Partial<ArrangementSettings> = {}): ArrangementSettings => ({
    ...settings,
    structure: false,
    ...over,
  });
  const add = (from: readonly ScoreEvent[], start: number): void => {
    for (const e of from) events.push({ ...e, time: start + e.time });
  };
  const tone = (
    type: 'melody' | 'harmony' | 'chord',
    midi: number,
    time: number,
    duration: number,
    gain: number,
    instrument: Instrument,
  ): void => {
    events.push({ type, midi, freq: midiToFreq(midi), time, duration, gain, instrument });
  };
  const chord = (index: number, time: number, duration: number): void => {
    if (!settings.chords || raga) return;
    for (const offset of chordSet[index]!) {
      tone('chord', root - 12 + offset, time, duration, CHORD_GAIN, 'pad');
    }
  };
  const drone = (time: number, duration: number): void => {
    if (!settings.chords || !raga) return;
    tone('chord', root - 12, time, duration, TANPURA_GAIN, 'tanpura');
    tone('chord', root, time, duration, TANPURA_GAIN, 'tanpura');
  };
  /** Say the name: exactly its own notes, with the backing the moment asks for. */
  const say = (celebrate: boolean): void => {
    for (let i = 0; i < says; i++) {
      const doubled = celebrate || i > 0;
      const plain = buildArrangement(lead, flat({ drums: settings.drums && celebrate }), partner);
      // Under the name the harmony rests on the home chord, so its notes are what you follow.
      add(
        plain.events.filter((e) => e.type !== 'chord' || raga),
        at,
      );
      for (let m = 0; m < nameBars; m++) chord(0, at + m * bar, bar);
      if (doubled) {
        for (const e of plain.events) {
          if (e.type !== 'melody' || e.voice === 2) continue;
          tone('harmony', e.midi + 12, at + e.time, e.duration, DOUBLE_GAIN, bells);
        }
      }
      at += nameBars * bar;
    }
  };

  // --- Opening: four rising bells. A long, slow greeting starts with the name instead. ---
  if (full || nameBars === 1) {
    sections.push({ kind: 'opening', time: at });
    const rise = seven ? [0, 2, 4, 7] : [0, 2, 3, 5];
    rise.forEach((step, i) => {
      tone('melody', root + semitones(scale, step), at + i * 2 * unit, 2 * unit, INTRO_GAIN, bells);
    });
    chord(0, at, bar);
    drone(at, bar);
    if (settings.drums)
      events.push({ type: 'drum', drum: raga ? 'ge' : 'kick', accent: true, time: at });
    at += bar;
  }

  sections.push({ kind: 'name', time: at });
  say(once);

  // --- The occasion's own melody, the same for everyone. ---
  sections.push({ kind: 'wish', time: at });
  const hook: Hook = HOOKS[HOOK_OF[occasion]];
  let startUnit = 0;
  const steps = (seven ? hook.seven : hook.five).map(([step, length]): NoteStep => {
    const midi = root + semitones(scale, step);
    const note: NoteStep = {
      kind: 'note',
      char: '',
      midi,
      harmonyMidi: midi + (step > 1 ? semitones(scale, step - 2) - semitones(scale, step) : 12),
      units: length,
      startUnit,
    };
    startUnit += length;
    return note;
  });
  const wish: Sequence = { text: '', scale, root, steps, totalUnits: startUnit };
  for (const e of buildArrangement(wish, flat()).events) {
    if (e.type === 'chord' && !raga) continue;
    if (e.type === 'drum') {
      events.push({ ...e, time: at + e.time });
      continue;
    }
    // These notes belong to no letter, so nothing in the name lights up for them.
    const free = { ...e };
    delete (free as { stepIndex?: number }).stepIndex;
    const gain = e.type === 'melody' ? HOOK_GAIN : e.type === 'harmony' ? HARMONY_GAIN : e.gain;
    events.push({ ...free, gain, time: at + e.time });
  }
  chord(0, at, bar / 2);
  chord(3, at + bar / 2, bar / 2);
  chord(1, at + bar, bar / 2);
  chord(0, at + 1.5 * bar, bar / 2);
  at += 2 * bar;

  if (!once) {
    sections.push({ kind: 'celebration', time: at });
    say(true);
  }

  // --- Tihai: one figure three times, so that its last note is the final Sa. ---
  if (full) {
    const top = SCALES[scale].semitones.length;
    for (let i = 0; i < MEASURE_UNITS; i++) {
      const step = top - 2 + (i % 3);
      tone('melody', root + semitones(scale, step), at + i * unit, unit, 0.8, settings.instrument);
      if (!settings.drums) continue;
      const lands = i % 3 === 2;
      if (raga) {
        if (lands) events.push({ type: 'drum', drum: 'ge', accent: true, time: at + i * unit });
        events.push({
          type: 'drum',
          drum: 'na',
          accent: lands,
          time: at + i * unit,
          freq: midiToFreq(root),
        });
      } else {
        events.push({
          type: 'drum',
          drum: lands ? 'kick' : 'hat',
          accent: lands,
          time: at + i * unit,
        });
      }
    }
    chord(3, at, bar / 2);
    chord(1, at + bar / 2, bar / 2);
    drone(at, bar);
    at += bar;
  }

  // --- Landing on Sa. ---
  sections.push({ kind: 'landing', time: at });
  const rest = RESOLVE_UNITS * unit;
  tone('melody', root + 12, at, rest, 0.9, settings.instrument);
  tone('harmony', root + 12, at, rest, DOUBLE_GAIN, bells);
  chord(0, at, rest);
  drone(at, rest);
  if (settings.drums)
    events.push({ type: 'drum', drum: raga ? 'ge' : 'kick', accent: true, time: at });
  at += rest;

  const ordered = events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.time - b.e.time || a.i - b.i)
    .map(({ e }) => e);
  return {
    events: ordered,
    durationSec: at,
    unit,
    measures: Math.ceil(at / bar - 1e-9),
    settings,
    sections,
    level: LEVEL[settings.instrument],
  };
}
