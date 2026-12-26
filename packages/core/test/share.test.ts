import { describe, it, expect } from 'vitest';
import {
  encodeShareHash,
  decodeShareHash,
  encodeTunePath,
  decodeTunePath,
  DEFAULT_SHARE,
  MAX_SWING_PERCENT,
  MAX_SHARE_TEXT_LENGTH,
  MAX_TEMPO,
  MIN_SWING_PERCENT,
  MIN_TEMPO,
  type ShareState,
  normalizeFrom,
} from '../src/share.js';
import { MAX_SWING, buildArrangement } from '../src/arrangement.js';
import { buildSequence } from '../src/sequence.js';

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

function wireHash(overrides: Partial<Record<'k' | 'b' | 's', number>> = {}): string {
  const wire = {
    t: 'A',
    m: 'major',
    k: 60,
    b: 96,
    i: 'pluck',
    c: true,
    d: true,
    h: false,
    l: false,
    s: 0,
    ...overrides,
  };
  return `?s=${Buffer.from(JSON.stringify(wire)).toString('base64url')}`;
}

function rawWireHash(json: string): string {
  return `?s=${Buffer.from(json).toString('base64url')}`;
}

function expectSafeArrangement(state: ShareState): void {
  const score = buildArrangement(buildSequence(state.text, state.scale, state.root), {
    tempo: state.tempo,
    swing: (state.swingPercent / MAX_SWING_PERCENT) * MAX_SWING,
    instrument: state.instrument,
    chords: state.chords,
    drums: state.drums,
    harmony: state.harmony,
    structure: state.structure,
  });

  expect(Number.isFinite(score.unit)).toBe(true);
  expect(score.unit).toBeGreaterThan(0);
  expect(Number.isFinite(score.durationSec)).toBe(true);
  expect(score.durationSec).toBeGreaterThanOrEqual(0);
  for (const event of score.events) {
    expect(Number.isFinite(event.time)).toBe(true);
    expect(event.time).toBeGreaterThanOrEqual(0);
    if ('duration' in event) {
      expect(Number.isFinite(event.duration)).toBe(true);
      expect(event.duration).toBeGreaterThanOrEqual(0);
    }
    if ('freq' in event) expect(Number.isFinite(event.freq)).toBe(true);
  }
}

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

  it.each([
    [{ b: 0 }, MIN_TEMPO, 0],
    [{ b: -120 }, MIN_TEMPO, 0],
    [{ b: 99_999 }, MAX_TEMPO, 0],
    [{ s: -999 }, 96, MIN_SWING_PERCENT],
    [{ s: 999 }, 96, MAX_SWING_PERCENT],
    [{ b: 120.6, s: 12.4 }, 121, 12],
  ] as const)('normalizes hostile numeric hash settings: %o', (overrides, tempo, swingPercent) => {
    const decoded = decodeShareHash(wireHash(overrides));
    expect(decoded).not.toBeNull();
    expect(decoded?.tempo).toBe(tempo);
    expect(decoded?.swingPercent).toBe(swingPercent);
    expectSafeArrangement(decoded!);
  });

  it.each([
    '{"t":"A","m":"major","k":60,"b":1e309,"i":"pluck","c":true,"d":true,"h":false,"l":false,"s":0}',
    '{"t":"A","m":"major","k":60,"b":96,"i":"pluck","c":true,"d":true,"h":false,"l":false,"s":1e309}',
    '{"t":"A","m":"major","k":60,"b":NaN,"i":"pluck","c":true,"d":true,"h":false,"l":false,"s":0}',
  ])('rejects non-finite-like numeric hash JSON: %s', (json) => {
    expect(decodeShareHash(rawWireHash(json))).toBeNull();
  });

  it.each([1e308, 72, -999, Number.POSITIVE_INFINITY])(
    'normalizes invalid hash root %s to the default key',
    (root) => {
      const hash = Number.isFinite(root)
        ? wireHash({ k: root })
        : rawWireHash(
            '{"t":"A","m":"major","k":1e309,"b":96,"i":"pluck","c":true,"d":true,"h":false,"l":false,"s":0}',
          );
      const decoded = decodeShareHash(hash);
      expect(decoded?.root).toBe(DEFAULT_SHARE.root);
      expectSafeArrangement(decoded!);
    },
  );

  it('caps hash text and partner text at the public 120-character limit', () => {
    const text = 'A'.repeat(MAX_SHARE_TEXT_LENGTH + 40);
    const partnerText = 'B'.repeat(MAX_SHARE_TEXT_LENGTH + 80);
    const hash = encodeShareHash({ ...sample, text, partnerText });
    const decoded = decodeShareHash(hash);

    expect(decoded?.text).toBe('A'.repeat(MAX_SHARE_TEXT_LENGTH));
    expect(decoded?.partnerText).toBe('B'.repeat(MAX_SHARE_TEXT_LENGTH));
    expectSafeArrangement(decoded!);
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

  it.each([
    ['bpm=0', MIN_TEMPO, 0],
    ['bpm=-40', MIN_TEMPO, 0],
    ['bpm=999999', MAX_TEMPO, 0],
    ['swing=-50', 96, MIN_SWING_PERCENT],
    ['swing=999', 96, MAX_SWING_PERCENT],
    ['bpm=Infinity,swing=NaN', 96, 0],
    ['bpm=1e309,swing=1e309', 96, 0],
  ] as const)('tune path normalizes hostile delta %s', (delta, tempo, swingPercent) => {
    const decoded = decodeTunePath(`/t/A/~${delta}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.tempo).toBe(tempo);
    expect(decoded?.swingPercent).toBe(swingPercent);
    expectSafeArrangement(decoded!);
  });

  it.each(['key=72', 'key=-999', 'key=999999', 'key=Infinity', 'key=1e309'])(
    'tune path normalizes invalid root delta %s to the default key',
    (delta) => {
      const decoded = decodeTunePath(`/t/A/~${delta}`);
      expect(decoded?.root).toBe(DEFAULT_SHARE.root);
      expectSafeArrangement(decoded!);
    },
  );

  it('caps tune-path text and partner text at the public 120-character limit', () => {
    const text = 'A'.repeat(MAX_SHARE_TEXT_LENGTH + 40);
    const partnerText = 'B'.repeat(MAX_SHARE_TEXT_LENGTH + 80);
    const decoded = decodeTunePath(
      `/t/${encodeURIComponent(text)}/${encodeURIComponent(partnerText)}`,
    );

    expect(decoded?.text).toBe('A'.repeat(MAX_SHARE_TEXT_LENGTH));
    expect(decoded?.partnerText).toBe('B'.repeat(MAX_SHARE_TEXT_LENGTH));
    expectSafeArrangement(decoded!);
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

describe('LOOP 18 additions round-trip (ADR-0006)', () => {
  it('carries a raga, a chromatic key and an Indian instrument through both link forms', () => {
    const state = {
      ...DEFAULT_SHARE,
      text: 'Ram',
      partnerText: '',
      scale: 'bhairav' as const,
      root: 61,
      instrument: 'sitar' as const,
    };
    expect(decodeShareHash(encodeShareHash(state))).toEqual(state);
    const path = encodeTunePath(state);
    expect(path).toBe('/t/Ram/~scale=bhairav,key=61,inst=sitar');
    expect(decodeTunePath(path)).toEqual(state);
  });

  it('never accepts the accompaniment-only tanpura as a melody instrument', () => {
    expect(decodeTunePath('/t/Ram/~inst=tanpura')!.instrument).toBe(DEFAULT_SHARE.instrument);
  });
});

describe('sender name (LOOP 27)', () => {
  const sent = { ...DEFAULT_SHARE, text: 'Priya', partnerText: '', from: 'Ram' };

  it('round-trips through ?s= and the clean path', () => {
    expect(decodeShareHash(encodeShareHash(sent))).toEqual(sent);
    expect(encodeTunePath(sent)).toBe('/t/Priya/~from=Ram');
    expect(decodeTunePath('/t/Priya/~from=Ram')).toEqual(sent);
  });

  it('keeps plain tunes free of the key', () => {
    expect('from' in decodeTunePath('/t/Priya')!).toBe(false);
    expect('from' in decodeTunePath('/t/Priya/~from=%20%20')!).toBe(false);
  });

  it('keeps a comma or a name in another script, and caps the length at 24', () => {
    const odd = { ...sent, from: 'दीदी, Maa' };
    expect(decodeTunePath(encodeTunePath(odd))).toEqual(odd);
    expect(decodeTunePath(`/t/Priya/~from=${'x'.repeat(60)}`)!.from).toBe('x'.repeat(24));
  });

  it('folds line breaks and spaces into one line', () => {
    expect(normalizeFrom('  Ram\n  Samal ')).toBe('Ram Samal');
  });
});

describe('gift links (LOOP 19)', () => {
  const gift = {
    ...DEFAULT_SHARE,
    text: 'Priya',
    partnerText: '',
    occasion: 'birthday' as const,
    message: 'With love, Ram & Sita / 2026?',
  };

  it('round-trips occasion and message through ?s= and the clean path', () => {
    expect(decodeShareHash(encodeShareHash(gift))).toEqual(gift);
    const path = encodeTunePath(gift);
    expect(path).toBe(
      '/t/Priya/~for=birthday,msg=With%20love%2C%20Ram%20%26%20Sita%20%2F%202026%3F',
    );
    expect(decodeTunePath(path)).toEqual(gift);
  });

  it('keeps plain tunes free of gift keys', () => {
    const plain = decodeTunePath('/t/Priya')!;
    expect('occasion' in plain).toBe(false);
    expect('message' in plain).toBe(false);
  });

  it('ignores unknown occasions but still plays the tune', () => {
    const tune = decodeTunePath('/t/Priya/~for=graduation,inst=bells')!;
    expect(tune.instrument).toBe('bells');
    expect('occasion' in tune).toBe(false);
  });

  it('caps and trims the message', () => {
    const long = decodeTunePath(`/t/Priya/~msg=${encodeURIComponent(` ${'x'.repeat(200)}`)}`)!;
    expect(long.message).toBe('x'.repeat(79));
  });

  it('never leaves half an emoji where a length limit cuts the text', () => {
    const name = `${'a'.repeat(119)}😀 more`;
    const tune = decodeTunePath(
      `/t/${encodeURIComponent(name)}/~msg=${encodeURIComponent(`${'x'.repeat(79)}😀`)}`,
    )!;
    expect(tune.text).toBe('a'.repeat(119));
    expect(tune.message).toBe('x'.repeat(79));
    expect(() => encodeTunePath({ ...tune, text: name.slice(0, 120) })).not.toThrow();
    expect(decodeTunePath(`/t/${encodeURIComponent('Asha 😀')}`)!.text).toBe('Asha 😀');
  });
});
