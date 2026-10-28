/**
 * Standard MIDI File (format 1) encoder for a {@link Score} — so a tune can continue in
 * GarageBand, FL Studio, MuseScore or any DAW. Pure and deterministic: the same score always
 * yields the same bytes. One conductor track (name, tempo, 4/4) plus one track per voice that is
 * present: melody, duet, harmony, chords/drone, and drums on the GM percussion channel.
 */

import type { DrumEvent, DrumKind, Instrument, Score, ToneEvent } from './arrangement.js';

/** Ticks per quarter note. One Swara unit (an eighth note) is half of this. */
export const MIDI_PPQ = 480;
const TICKS_PER_UNIT = MIDI_PPQ / 2;
/** Length given to each (unpitched) drum hit. */
const DRUM_TICKS = 60;

/** General MIDI programs (0-based) — the closest standard sound for each Swara voice. */
export const GM_PROGRAMS: Readonly<Record<Instrument, number>> = {
  musicbox: 10, // Music Box
  pluck: 24, // Acoustic Guitar (nylon)
  marimba: 12, // Marimba
  bells: 14, // Tubular Bells
  pad: 88, // Pad 1 (new age)
  sitar: 104, // Sitar
  bansuri: 73, // Flute
  tanpura: 104, // Sitar (GM has no tanpura)
};

/** General MIDI percussion keys: the kit, and congas standing in for tabla strokes. */
export const GM_DRUMS: Readonly<Record<DrumKind, number>> = {
  kick: 36,
  snare: 38,
  hat: 42,
  ge: 64, // Low Conga ≈ bayan
  na: 63, // Open High Conga ≈ dayan
  ti: 62, // Mute High Conga ≈ damped stroke
};

interface MidiNote {
  readonly tick: number;
  readonly length: number;
  readonly key: number;
  readonly velocity: number;
}

interface TrackSpec {
  readonly name: string;
  readonly channel: number;
  /** null for the percussion channel (no program change). */
  readonly program: number | null;
  readonly notes: readonly MidiNote[];
}

function ascii(text: string): number[] {
  return Array.from(text, (c) => c.charCodeAt(0) & 0x7f);
}

/** MIDI variable-length quantity. */
export function vlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const out = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return out;
}

function u32(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function chunk(type: string, body: readonly number[]): number[] {
  return [...ascii(type), ...u32(body.length), ...body];
}

const clamp7 = (v: number): number => Math.min(127, Math.max(1, Math.round(v)));

function ticksOf(seconds: number, unit: number): number {
  return Math.round((seconds / unit) * TICKS_PER_UNIT);
}

/** Velocity scaled within a voice: its loudest note → 120, silence → 40. */
function toneNotes(events: readonly ToneEvent[], unit: number): MidiNote[] {
  const max = Math.max(...events.map((e) => e.gain));
  return events.map((e) => ({
    tick: ticksOf(e.time, unit),
    length: Math.max(1, ticksOf(e.duration, unit)),
    key: e.midi,
    velocity: clamp7(40 + (80 * e.gain) / max),
  }));
}

function drumNotes(events: readonly DrumEvent[], unit: number): MidiNote[] {
  return events.map((e) => ({
    tick: ticksOf(e.time, unit),
    length: DRUM_TICKS,
    key: GM_DRUMS[e.drum],
    velocity: e.accent ? 100 : 70,
  }));
}

function trackBody({ name, channel, program, notes }: TrackSpec): number[] {
  const body: number[] = [0, 0xff, 0x03, ...vlq(name.length), ...ascii(name)];
  if (program !== null) body.push(0, 0xc0 | channel, program);

  // Note-offs sort before note-ons at the same tick, so a repeated pitch re-strikes cleanly.
  const messages = notes
    .flatMap((n, i) => [
      { tick: n.tick, order: 1, i, bytes: [0x90 | channel, n.key, n.velocity] },
      { tick: n.tick + n.length, order: 0, i, bytes: [0x80 | channel, n.key, 0x40] },
    ])
    .sort((a, b) => a.tick - b.tick || a.order - b.order || a.i - b.i);

  let last = 0;
  for (const m of messages) {
    body.push(...vlq(m.tick - last), ...m.bytes);
    last = m.tick;
  }
  body.push(0, 0xff, 0x2f, 0x00);
  return body;
}

/**
 * Encode a score as a format-1 Standard MIDI File. Times are quantized to 1/240 of a unit
 * (swing survives as offset ticks). Returns the complete `.mid` bytes.
 */
export function encodeMidi(score: Score, title = 'Swara'): Uint8Array {
  const { unit } = score;
  const tones = score.events.filter((e): e is ToneEvent => e.type !== 'drum');
  const drums = score.events.filter((e): e is DrumEvent => e.type === 'drum');

  const lead = tones.filter((e) => e.type === 'melody' && e.voice !== 2);
  const duet = tones.filter((e) => e.type === 'melody' && e.voice === 2);
  const harmony = tones.filter((e) => e.type === 'harmony');
  const chords = tones.filter((e) => e.type === 'chord');

  const voice = (name: string, channel: number, events: readonly ToneEvent[]): TrackSpec | null =>
    events.length === 0
      ? null
      : {
          name,
          channel,
          program: GM_PROGRAMS[events[0]!.instrument],
          notes: toneNotes(events, unit),
        };

  const tracks = [
    voice('Melody', 0, lead),
    voice('Duet', 1, duet),
    voice('Harmony', 2, harmony),
    voice(chords[0]?.instrument === 'tanpura' ? 'Tanpura' : 'Chords', 3, chords),
    drums.length === 0
      ? null
      : { name: 'Drums', channel: 9, program: null, notes: drumNotes(drums, unit) },
  ].filter((t): t is TrackSpec => t !== null);

  const tempo = score.settings.tempo;
  const microsPerQuarter = Math.round(60_000_000 / tempo);
  const name = ascii(title).slice(0, 64);
  const conductor = [
    0,
    0xff,
    0x03,
    ...vlq(name.length),
    ...name,
    0,
    0xff,
    0x51,
    0x03,
    (microsPerQuarter >> 16) & 0xff,
    (microsPerQuarter >> 8) & 0xff,
    microsPerQuarter & 0xff,
    0,
    0xff,
    0x58,
    0x04,
    0x04,
    0x02,
    0x18,
    0x08,
    0,
    0xff,
    0x2f,
    0x00,
  ];

  const ntrks = tracks.length + 1;
  const header = chunk('MThd', [
    0,
    1,
    (ntrks >> 8) & 0xff,
    ntrks & 0xff,
    MIDI_PPQ >> 8,
    MIDI_PPQ & 0xff,
  ]);
  const bytes = [
    ...header,
    ...chunk('MTrk', conductor),
    ...tracks.flatMap((t) => chunk('MTrk', trackBody(t))),
  ];
  return Uint8Array.from(bytes);
}
