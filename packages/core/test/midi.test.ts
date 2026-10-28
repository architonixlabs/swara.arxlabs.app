import { describe, it, expect } from 'vitest';
import { encodeMidi, vlq, GM_DRUMS } from '../src/encode-midi.js';
import {
  buildArrangement,
  DEFAULT_SETTINGS,
  type Score,
  type ArrangementSettings,
} from '../src/arrangement.js';
import { buildSequence } from '../src/sequence.js';

const settings: ArrangementSettings = {
  ...DEFAULT_SETTINGS,
  tempo: 120,
  chords: false,
  drums: false,
  structure: false,
};

/** One C4 quarter note on pluck at 120 bpm (unit = 0.25 s, so 0.5 s = 2 units = 480 ticks). */
const ONE_NOTE: Score = {
  events: [
    {
      type: 'melody',
      time: 0,
      duration: 0.5,
      midi: 60,
      freq: 261.63,
      gain: 1,
      instrument: 'pluck',
    },
  ],
  durationSec: 2,
  unit: 0.25,
  measures: 1,
  settings,
};

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

describe('vlq (variable-length quantity)', () => {
  it('encodes the SMF spec examples', () => {
    expect(vlq(0)).toEqual([0x00]);
    expect(vlq(0x7f)).toEqual([0x7f]);
    expect(vlq(0x80)).toEqual([0x81, 0x00]);
    expect(vlq(480)).toEqual([0x83, 0x60]);
    expect(vlq(0x3fff)).toEqual([0xff, 0x7f]);
    expect(vlq(0x200000)).toEqual([0x81, 0x80, 0x80, 0x00]);
  });
});

describe('GOLDEN — encodeMidi, one note (hand-derived bytes)', () => {
  it('produces the exact Standard MIDI File', () => {
    // prettier-ignore
    const expected = [
      // MThd: length 6, format 1, 2 tracks, 480 ticks/quarter.
      ...ascii('MThd'), 0, 0, 0, 6, 0, 1, 0, 2, 0x01, 0xe0,
      // Conductor: name "Swara", tempo 500000 µs/quarter (120 bpm), 4/4, end. 28 bytes.
      ...ascii('MTrk'), 0, 0, 0, 28,
      0, 0xff, 0x03, 5, ...ascii('Swara'),
      0, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,
      0, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
      0, 0xff, 0x2f, 0x00,
      // Melody: name, program 24 (nylon guitar), note-on C4 vel 120, +480 note-off, end. 26 bytes.
      ...ascii('MTrk'), 0, 0, 0, 26,
      0, 0xff, 0x03, 6, ...ascii('Melody'),
      0, 0xc0, 24,
      0, 0x90, 60, 120,
      0x83, 0x60, 0x80, 60, 0x40,
      0, 0xff, 0x2f, 0x00,
    ];
    expect(Array.from(encodeMidi(ONE_NOTE))).toEqual(expected);
  });
});

describe('encodeMidi on real arrangements', () => {
  const seq = buildSequence('Ada Lovelace', 'bhairav', 62);
  const partner = buildSequence('Ram', 'bhairav', 62);
  const full = buildArrangement(
    seq,
    { ...settings, chords: true, drums: true, harmony: true, structure: true },
    partner,
  );
  const bytes = encodeMidi(full, 'Ada Lovelace');
  const text = String.fromCharCode(...bytes);

  it('writes one track per present voice plus the conductor', () => {
    expect(text.split('MTrk')).toHaveLength(1 + 6); // conductor + melody, duet, harmony, tanpura, drums
    for (const name of ['Melody', 'Duet', 'Harmony', 'Tanpura', 'Drums']) {
      expect(text).toContain(name);
    }
    expect(bytes[10]! * 256 + bytes[11]!).toBe(6); // ntrks
  });

  it('balances every note-on with a note-off', () => {
    let on = 0;
    let off = 0;
    for (let i = 0; i < bytes.length - 2; i++) {
      const status = bytes[i]! & 0xf0;
      const isEvent = bytes[i + 1]! < 0x80 && bytes[i + 2]! < 0x80;
      if (status === 0x90 && isEvent) on++;
      if (status === 0x80 && isEvent && bytes[i + 2] === 0x40) off++;
    }
    expect(on).toBeGreaterThan(0);
    expect(off).toBe(on);
  });

  it('puts tabla strokes on the GM percussion channel as congas', () => {
    const drumOns = [];
    for (let i = 0; i < bytes.length - 2; i++) {
      if (bytes[i] === 0x99) drumOns.push(bytes[i + 1]);
    }
    expect(new Set(drumOns)).toEqual(new Set([GM_DRUMS.ge, GM_DRUMS.na, GM_DRUMS.ti]));
  });

  it('is deterministic and omits tracks for absent voices', () => {
    expect(encodeMidi(full, 'Ada Lovelace')).toEqual(bytes);
    const solo = encodeMidi(buildArrangement(seq, settings));
    expect(String.fromCharCode(...solo).split('MTrk')).toHaveLength(3);
  });
});
