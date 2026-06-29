import { describe, it, expect } from 'vitest';
import {
  encodeShareHash,
  decodeShareHash,
  encodeTunePath,
  decodeTunePath,
  DEFAULT_SHARE,
  type ShareState,
} from '../src/share.js';

const sample: ShareState = {
  text: 'Ram Chandra Samal',
  partnerText: '',
  scale: 'pentatonic-major',
  root: 62,
  tempo: 96,
  instrument: 'pluck',
  chords: true,
  drums: true,
  harmony: false,
  loop: false,
  swingPercent: 0,
  structure: true,
};

describe('share hash (§4)', () => {
  it('round-trips state exactly', () => {
    const hash = encodeShareHash(sample);
    expect(hash.startsWith('?s=')).toBe(true);
    expect(hash.includes('#')).toBe(false);
    expect(decodeShareHash(hash)).toEqual(sample);
  });

  it('is deterministic', () => {
    expect(encodeShareHash(sample)).toBe(encodeShareHash(sample));
  });

  it('reproduces the exact tune for a varied state (unicode + all flags)', () => {
    const s: ShareState = {
      text: 'Café déjà — 日本語!',
      partnerText: 'Solène',
      scale: 'hirajoshi',
      root: 69,
      tempo: 140,
      instrument: 'bells',
      chords: false,
      drums: false,
      harmony: true,
      loop: true,
      swingPercent: 36,
      structure: false,
    };
    expect(decodeShareHash(encodeShareHash(s))).toEqual(s);
  });

  it('back-compat: a link without the structure key defaults structure on', () => {
    const legacy = {
      t: 'x',
      m: 'major',
      k: 60,
      b: 96,
      i: 'pluck',
      c: true,
      d: true,
      h: false,
      l: false,
      s: 0,
    };
    const b64 = Buffer.from(JSON.stringify(legacy)).toString('base64url');
    const decoded = decodeShareHash(`#s=${b64}`);
    expect(decoded?.structure).toBe(true);
  });

  it('decodes from a full URL containing the fragment', () => {
    const hash = encodeShareHash(sample);
    expect(decodeShareHash(`https://swara.arxlabs.app/${hash}`)).toEqual(sample);
  });

  it('returns null for missing / malformed hashes', () => {
    expect(decodeShareHash('')).toBeNull();
    expect(decodeShareHash('#nope')).toBeNull();
    expect(decodeShareHash('#s=!!!notbase64!!!')).toBeNull();
    expect(decodeShareHash('#s=' + btoa('{"t":"x"}'))).toBeNull(); // incomplete payload
  });

  const defaultTune: ShareState = { ...DEFAULT_SHARE, text: 'Ananya', partnerText: '' };

  it('tune path: default tune is a clean /t/<text> path (no deltas, no query/base64)', () => {
    const path = encodeTunePath(defaultTune);
    expect(path).toBe('/t/Ananya');
    expect(path.includes('?')).toBe(false);
    expect(path.includes('=')).toBe(false);
    expect(decodeTunePath(path)).toEqual(defaultTune);
  });

  it('tune path: round-trips a duet + custom settings losslessly (readable deltas)', () => {
    const tune: ShareState = {
      ...DEFAULT_SHARE,
      text: 'Moonlight & stars',
      partnerText: 'Solène',
      scale: 'lydian',
      instrument: 'bells',
      tempo: 132,
      harmony: true,
      loop: true,
      swingPercent: 24,
    };
    const path = encodeTunePath(tune);
    expect(path.startsWith('/t/Moonlight')).toBe(true);
    expect(path.includes('?')).toBe(false); // no query string
    expect(path.includes('inst=bells')).toBe(true); // readable, not base64
    expect(decodeTunePath(path)).toEqual(tune);
    expect(decodeTunePath(`https://swara.arxlabs.app${path}`)).toEqual(tune);
    // The image variant /og/t/<…> decodes too.
    expect(decodeTunePath(`https://swara.arxlabs.app/og${path}`)).toEqual(tune);
  });

  it('tune path: returns null when absent or empty', () => {
    expect(decodeTunePath('https://swara.arxlabs.app/')).toBeNull();
    expect(decodeTunePath('/t/')).toBeNull();
    expect(decodeTunePath('/t/%20')).toBeNull();
  });

  it('rejects invalid enum values', () => {
    const bad = encodeShareHash(sample).replace('#s=', '');
    // Tamper is hard to construct meaningfully; instead encode a hand-made invalid scale.
    const wire = {
      t: 'x',
      m: 'not-a-scale',
      k: 60,
      b: 96,
      i: 'pluck',
      c: true,
      d: true,
      h: false,
      l: false,
      s: 0,
    };
    const b64 = Buffer.from(JSON.stringify(wire)).toString('base64url');
    expect(decodeShareHash(`#s=${b64}`)).toBeNull();
    expect(bad.length).toBeGreaterThan(0);
  });
});
