/**
 * Engine-agnostic arrangement — turns a {@link Sequence} into a deterministic {@link Score}:
 * a flat list of timed events (melody, harmony, chords, drums) with absolute times in seconds.
 *
 * Pure: no Web Audio, no DOM. The live engine (apps/web) and the offline renderer (LOOP 4) both
 * consume the same `Score`, so exported audio always matches what you hear (per ADR-0002).
 * Constants and rules are exactly per CLAUDE.md §4.
 */

import { SCALES, midiToFreq } from './theory.js';
import type { Sequence, NoteStep } from './sequence.js';

export type Instrument =
  | 'musicbox'
  | 'pluck'
  | 'marimba'
  | 'bells'
  | 'pad'
  | 'sitar'
  | 'bansuri'
  /** Accompaniment only: the raga drone. Never a selectable melody instrument. */
  | 'tanpura';

/** Selectable melody instruments (sitar + bansuri added in LOOP 18, ADR-0006). */
export const INSTRUMENTS: readonly Instrument[] = [
  'musicbox',
  'pluck',
  'marimba',
  'bells',
  'pad',
  'sitar',
  'bansuri',
];
export const DEFAULT_INSTRUMENT: Instrument = 'pluck';

/** Units in one measure (an eighth-note grid), per §4. */
export const MEASURE_UNITS = 8;

/** Swing UI maps 0–36% → fraction 0–0.36. */
export const MAX_SWING = 0.36;

/** Major-ish chord set (I V vi IV), semitone offsets, per §4. */
export const MAJOR_CHORDS: readonly (readonly number[])[] = [
  [0, 4, 7],
  [7, 11, 14],
  [9, 12, 16],
  [5, 9, 12],
];

/** Minor-ish chord set (i VI III VII), per §4. */
export const MINOR_CHORDS: readonly (readonly number[])[] = [
  [0, 3, 7],
  [8, 12, 15],
  [3, 7, 10],
  [10, 14, 17],
];

/** Per-voice gains (melody = 1; harmony = 0.5 per §4; pad kept low to sit under the melody). */
export const MELODY_GAIN = 1;
export const HARMONY_GAIN = 0.5;
export const CHORD_GAIN = 0.18;

/** Kit drums for Western moods; tabla strokes (bayan `ge`, dayan `na`, damped `ti`) for ragas. */
export type DrumKind = 'kick' | 'snare' | 'hat' | 'ge' | 'na' | 'ti';

/** Tanpura level — a quiet bed under the melody, like the pad chords. */
export const TANPURA_GAIN = 0.16;
/** Tanpura cycle within a measure: unit index → string (`drone` = Pa/Ma, `sa`, `low` = kharaj Sa). */
export const TANPURA_CYCLE: readonly (readonly [number, 'drone' | 'sa' | 'low'])[] = [
  [0, 'drone'],
  [2, 'sa'],
  [4, 'sa'],
  [6, 'low'],
];
/**
 * Keherwa theka — the 8-beat tabla cycle `dha ge na ti | na ti dhi na`, one stroke per unit.
 * `dha`/`dhi` are bayan + dayan together (`ge` + `na`).
 */
export const KEHERWA: readonly (readonly DrumKind[])[] = [
  ['ge', 'na'],
  ['ge'],
  ['na'],
  ['ti'],
  ['na'],
  ['ti'],
  ['ge', 'na'],
  ['na'],
];

export interface ArrangementSettings {
  /** Beats per minute. */
  readonly tempo: number;
  /** Swing fraction 0..0.36 (NOT the 0–36 percent UI value). */
  readonly swing: number;
  readonly instrument: Instrument;
  readonly chords: boolean;
  readonly drums: boolean;
  readonly harmony: boolean;
  /**
   * Song structure: an intro→build→resolve dynamic arc, lighter intro/outro drums, and a
   * cadence to the tonic at the end. Deterministic; off reproduces the flat single-pass
   * arrangement (keeps the original golden contracts).
   */
  readonly structure: boolean;
}

export const DEFAULT_SETTINGS: ArrangementSettings = {
  tempo: 96,
  swing: 0,
  instrument: DEFAULT_INSTRUMENT,
  chords: true,
  drums: true,
  harmony: false,
  structure: true,
};

/** Structure shaping constants. */
export const INTRO_INTENSITY = 0.6; // quieter opening
export const RESOLVE_INTENSITY = 0.75; // gentle wind-down on the final measure
export const RESOLVE_UNITS = 4; // length of the appended cadence (half a measure)

interface BaseEvent {
  /** Absolute start time in seconds from the pass start. */
  readonly time: number;
  /** Index of the originating step (for ribbon highlighting), when applicable. */
  readonly stepIndex?: number;
}

export interface ToneEvent extends BaseEvent {
  readonly type: 'melody' | 'harmony' | 'chord';
  readonly midi: number;
  readonly freq: number;
  readonly duration: number;
  readonly gain: number;
  readonly instrument: Instrument;
  /** Melody voice: 1 = lead (default/undefined), 2 = duet partner. */
  readonly voice?: 1 | 2;
}

/** Relative gain of the duet (second-name) voice — sits just under the lead. */
export const DUET_GAIN = 0.72;

export interface DrumEvent extends BaseEvent {
  readonly type: 'drum';
  readonly drum: DrumKind;
  readonly accent: boolean;
  /** Tuned strokes only (the tabla dayan rings at Sa). */
  readonly freq?: number;
}

export type ScoreEvent = ToneEvent | DrumEvent;

/** A part of a greeting (see `greeting.ts`), so that pictures can follow the music. */
export interface ScoreSection {
  readonly kind: 'opening' | 'name' | 'wish' | 'celebration' | 'landing';
  /** Seconds from the start of the pass. */
  readonly time: number;
}

export interface Score {
  readonly events: readonly ScoreEvent[];
  /** Length of one pass in seconds (whole measures). */
  readonly durationSec: number;
  /** Seconds per eighth-note unit (`60 / tempo / 2`). */
  readonly unit: number;
  /** Number of whole 8-unit measures in the pass. */
  readonly measures: number;
  readonly settings: ArrangementSettings;
  /** Greetings only: where each part begins. */
  readonly sections?: readonly ScoreSection[];
  /** Mix level into the limiter, 1 when absent. Greetings stack more parts and need headroom. */
  readonly level?: number;
}

/** Seconds per eighth-note unit, per §4. */
export function unitDuration(tempo: number): number {
  return 60 / tempo / 2;
}

/** Swing offset for a unit index: odd indices start late by `swing * unit`, per §4. */
export function swingOffset(unitIndex: number, unit: number, swing: number): number {
  return unitIndex % 2 === 1 ? swing * unit : 0;
}

/**
 * Build the deterministic {@link Score} for a sequence under the given settings.
 * Chords and drums span whole measures covering the melody; drums are swung, chords are not.
 */
export function buildArrangement(
  seq: Sequence,
  settings: ArrangementSettings,
  partner?: Sequence,
): Score {
  const unit = unitDuration(settings.tempo);
  const { swing, structure } = settings;
  const events: ScoreEvent[] = [];

  // The song spans the longer of the two voices (a duet covers both names).
  const totalUnits = Math.max(seq.totalUnits, partner?.totalUnits ?? 0);
  const measures = totalUnits === 0 ? 0 : Math.ceil(totalUnits / MEASURE_UNITS);
  const lastM = measures - 1;
  const minorish = SCALES[seq.scale].minor;
  const chordSet = minorish ? MINOR_CHORDS : MAJOR_CHORDS;
  const padRoot = seq.root - 12;
  const raga = SCALES[seq.scale].raga;
  const tanpuraMidi = (string: 'drone' | 'sa' | 'low'): number =>
    string === 'sa' ? seq.root : string === 'low' ? padRoot : padRoot + (raga?.drone ?? 7);
  const pushTanpura = (string: 'drone' | 'sa' | 'low', time: number, gain: number): void => {
    const midi = tanpuraMidi(string);
    events.push({
      type: 'chord',
      time,
      duration: 4 * unit,
      midi,
      freq: midiToFreq(midi),
      gain,
      instrument: 'tanpura',
    });
  };

  // Dynamic arc: quieter intro that builds to full, easing back on the final measure.
  // Returns 1 when structure is off or there's only one measure — the flat single-pass mix.
  const measureIntensity = (m: number): number => {
    if (!structure || measures <= 1) return 1;
    if (m >= lastM) return RESOLVE_INTENSITY;
    const t = lastM <= 1 ? 1 : m / (lastM - 1);
    return INTRO_INTENSITY + (1 - INTRO_INTENSITY) * Math.min(1, t);
  };

  // --- Melody + harmony ---
  seq.steps.forEach((step, stepIndex) => {
    if (step.kind !== 'note') return;
    const note = step as NoteStep;
    const time = note.startUnit * unit + swingOffset(note.startUnit, unit, swing);
    const duration = note.units * unit;
    const dyn = measureIntensity(Math.floor(note.startUnit / MEASURE_UNITS));

    events.push({
      type: 'melody',
      time,
      duration,
      midi: note.midi,
      freq: midiToFreq(note.midi),
      gain: MELODY_GAIN * dyn,
      instrument: settings.instrument,
      stepIndex,
    });

    if (settings.harmony) {
      events.push({
        type: 'harmony',
        time,
        duration,
        midi: note.harmonyMidi,
        freq: midiToFreq(note.harmonyMidi),
        gain: HARMONY_GAIN * dyn,
        instrument: settings.instrument,
        stepIndex,
      });
    }
  });

  // --- Duet: the partner name as a second, interweaving melody voice.
  // Carries its own `stepIndex` (into the partner sequence) so it can be highlighted in sync. ---
  if (partner && partner.totalUnits > 0) {
    partner.steps.forEach((step, stepIndex) => {
      if (step.kind !== 'note') return;
      const note = step as NoteStep;
      const time = note.startUnit * unit + swingOffset(note.startUnit, unit, swing);
      const duration = note.units * unit;
      const dyn = measureIntensity(Math.floor(note.startUnit / MEASURE_UNITS));
      events.push({
        type: 'melody',
        voice: 2,
        time,
        duration,
        midi: note.midi,
        freq: midiToFreq(note.midi),
        gain: DUET_GAIN * dyn,
        instrument: settings.instrument,
        stepIndex,
      });
    });
  }

  // --- Raga drone: the tanpura cycle replaces the chord progression (not swung) ---
  if (raga && settings.chords && measures > 0) {
    for (let m = 0; m < measures; m++) {
      const dyn = measureIntensity(m);
      for (const [idx, string] of TANPURA_CYCLE) {
        pushTanpura(string, (m * MEASURE_UNITS + idx) * unit, TANPURA_GAIN * dyn);
      }
    }
  }

  // --- Chords (per measure; pad voiced at root-12 + offset; not swung) ---
  if (!raga && settings.chords && measures > 0) {
    for (let m = 0; m < measures; m++) {
      const chord = chordSet[m % chordSet.length]!;
      const time = m * MEASURE_UNITS * unit;
      const duration = MEASURE_UNITS * unit;
      const dyn = measureIntensity(m);
      for (const offset of chord) {
        const midi = padRoot + offset;
        events.push({
          type: 'chord',
          time,
          duration,
          midi,
          freq: midiToFreq(midi),
          gain: CHORD_GAIN * dyn,
          instrument: 'pad',
        });
      }
    }
  }

  // --- Tabla (ragas, per measure, swung): the Keherwa theka with the dayan tuned to Sa.
  // With structure: the intro keeps only the dayan (plus dha on sam) and the outro thins to
  // dha on sam + one na. ---
  if (raga && settings.drums && measures > 0) {
    const sa = midiToFreq(seq.root);
    for (let m = 0; m < measures; m++) {
      const intro = structure && m === 0 && measures > 1;
      const outro = structure && m === lastM && measures > 1;
      const base = m * MEASURE_UNITS;
      KEHERWA.forEach((strokes, idx) => {
        if (outro && idx !== 0 && idx !== 4) return;
        const ui = base + idx;
        const time = ui * unit + swingOffset(ui, unit, swing);
        for (const drum of strokes) {
          if (intro && drum === 'ge' && idx !== 0) continue;
          if (outro && idx === 4 && drum !== 'na') continue;
          const accent = idx === 0;
          events.push(
            drum === 'na'
              ? { type: 'drum', drum, accent, time, freq: sa }
              : { type: 'drum', drum, accent, time },
          );
        }
      });
    }
  }

  // --- Drums (per measure, swung): kick 0&4, snare 2&6, hat every idx (accent on even).
  // With structure: the intro drops the snare and the outro thins to a single kick + soft hats. ---
  if (!raga && settings.drums && measures > 0) {
    for (let m = 0; m < measures; m++) {
      const intro = structure && m === 0 && measures > 1;
      const outro = structure && m === lastM && measures > 1;
      const base = m * MEASURE_UNITS;
      for (let idx = 0; idx < MEASURE_UNITS; idx++) {
        const ui = base + idx;
        const time = ui * unit + swingOffset(ui, unit, swing);
        if (idx === 0 || (idx === 4 && !outro)) {
          events.push({ type: 'drum', drum: 'kick', accent: true, time });
        }
        if ((idx === 2 || idx === 6) && !intro && !outro) {
          events.push({ type: 'drum', drum: 'snare', accent: true, time });
        }
        events.push({ type: 'drum', drum: 'hat', accent: idx % 2 === 0 && !outro, time });
      }
    }
  }

  let durationSec = measures * MEASURE_UNITS * unit;

  // --- Real ending: a resolving tonic note (+ tonic chord) in an appended half-measure. ---
  if (structure && measures > 0) {
    const notes = seq.steps.filter((s): s is NoteStep => s.kind === 'note');
    if (notes.length > 0) {
      const lastMidi = notes[notes.length - 1]!.midi;
      let tonic = seq.root;
      while (tonic < lastMidi - 6) tonic += 12;
      while (tonic > lastMidi + 6) tonic -= 12;
      const time = measures * MEASURE_UNITS * unit;
      const duration = RESOLVE_UNITS * unit;
      events.push({
        type: 'melody',
        time,
        duration,
        midi: tonic,
        freq: midiToFreq(tonic),
        gain: MELODY_GAIN,
        instrument: settings.instrument,
      });
      if (settings.chords && raga) {
        pushTanpura('low', time, TANPURA_GAIN);
        pushTanpura('sa', time, TANPURA_GAIN);
      } else if (settings.chords) {
        const tonicChord = minorish ? MINOR_CHORDS[0]! : MAJOR_CHORDS[0]!;
        for (const offset of tonicChord) {
          const midi = padRoot + offset;
          events.push({
            type: 'chord',
            time,
            duration,
            midi,
            freq: midiToFreq(midi),
            gain: CHORD_GAIN,
            instrument: 'pad',
          });
        }
      }
      durationSec += RESOLVE_UNITS * unit;
    }
  }

  // Stable sort by time so consumers can schedule in order.
  const ordered = events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.time - b.e.time || a.i - b.i)
    .map(({ e }) => e);

  return {
    events: ordered,
    durationSec,
    unit,
    measures,
    settings,
  };
}
