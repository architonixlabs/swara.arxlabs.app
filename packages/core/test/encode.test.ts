import { describe, it, expect } from 'vitest';
import { encodeWav, wavFrameCount, WAV_HEADER_BYTES } from '../src/encode-wav.js';
import { encodeMp3, hasMp3FrameSync } from '../src/encode-mp3.js';

/** A deterministic 1-second stereo sine pair at the given rate. */
function sine(rate: number, seconds: number, freq: number): Float32Array {
  const out = new Float32Array(Math.floor(rate * seconds));
  for (let i = 0; i < out.length; i++) out[i] = Math.sin((2 * Math.PI * freq * i) / rate) * 0.5;
  return out;
}

describe('encodeWav', () => {
  const rate = 44100;
  const left = sine(rate, 0.5, 440);
  const right = sine(rate, 0.5, 554);
  const wav = encodeWav([left, right], rate);

  it('writes a canonical RIFF/WAVE header', () => {
    const txt = (o: number, n: number) =>
      String.fromCharCode(...Array.from(wav.subarray(o, o + n)));
    expect(txt(0, 4)).toBe('RIFF');
    expect(txt(8, 4)).toBe('WAVE');
    expect(txt(12, 4)).toBe('fmt ');
    expect(txt(36, 4)).toBe('data');
    const view = new DataView(wav.buffer);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // channels
    expect(view.getUint32(24, true)).toBe(rate);
    expect(view.getUint16(34, true)).toBe(16); // bits
  });

  it('encodes the expected number of frames (→ duration)', () => {
    expect(wavFrameCount(wav, 2)).toBe(left.length);
    expect(wav.byteLength).toBe(WAV_HEADER_BYTES + left.length * 2 * 2);
    // Duration check: frames / rate ≈ 0.5 s
    expect(wavFrameCount(wav, 2) / rate).toBeCloseTo(0.5, 6);
  });

  it('is deterministic and rejects ragged channels', () => {
    expect(encodeWav([left, right], rate)).toEqual(wav);
    expect(() => encodeWav([left, right.subarray(0, 10)], rate)).toThrow();
    expect(() => encodeWav([], rate)).toThrow();
  });
});

describe('encodeMp3 (vendored @breezystack/lamejs)', () => {
  const rate = 44100;
  const left = sine(rate, 0.3, 440);
  const right = sine(rate, 0.3, 330);

  it('begins with a valid MPEG frame sync', () => {
    const mp3 = encodeMp3([left, right], rate);
    expect(mp3.byteLength).toBeGreaterThan(100);
    expect(hasMp3FrameSync(mp3)).toBe(true);
    // Raw first-byte check: 0xFF then top 3 bits set.
    expect(mp3[0]).toBe(0xff);
    expect((mp3[1]! & 0xe0) === 0xe0).toBe(true);
  });

  it('mono encodes from a single channel', () => {
    const mp3 = encodeMp3([left], rate);
    expect(hasMp3FrameSync(mp3)).toBe(true);
  });

  it('is deterministic across runs (byte-identical)', () => {
    expect(encodeMp3([left, right], rate)).toEqual(encodeMp3([left, right], rate));
  });
});
