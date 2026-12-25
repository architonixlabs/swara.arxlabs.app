import { describe, it, expect } from 'vitest';
import { buildGifPalette, GifEncoder } from '../src/encode-gif.js';

/** A small independent GIF reader: returns each frame as composited palette colours. */
function decode(gif: Uint8Array): { width: number; height: number; frames: string[][] } {
  const u16 = (o: number): number => gif[o]! | (gif[o + 1]! << 8);
  const width = u16(6);
  const height = u16(8);
  const table = 13;
  const frames: string[][] = [];
  const screen = new Array<string>(width * height).fill('');
  let p = table + 768;
  let transparent = -1;
  for (;;) {
    const tag = gif[p++]!;
    if (tag === 0x3b) break;
    if (tag === 0x21) {
      if (gif[p] === 0xf9) transparent = gif[p + 5]!;
      p++;
      while (gif[p] !== 0) p += gif[p]! + 1;
      p++;
      continue;
    }
    expect(tag).toBe(0x2c);
    p += 9;
    const min = gif[p++]!;
    const data: number[] = [];
    while (gif[p] !== 0) {
      data.push(...gif.subarray(p + 1, p + 1 + gif[p]!));
      p += gif[p]! + 1;
    }
    p++;

    const clear = 1 << min;
    let size = min + 1;
    let bit = 0;
    const read = (): number => {
      let code = 0;
      for (let i = 0; i < size; i++, bit++) code |= ((data[bit >> 3]! >> (bit & 7)) & 1) << i;
      return code;
    };
    let dict: number[][] = [];
    let prev: number[] | null = null;
    const pixels: number[] = [];
    for (;;) {
      const code = read();
      if (code === clear) {
        dict = Array.from({ length: clear + 2 }, (_, i) => [i]);
        size = min + 1;
        prev = null;
        continue;
      }
      if (code === clear + 1) break;
      const entry: number[] = dict[code] ?? [...prev!, prev![0]!];
      for (const v of entry) pixels.push(v);
      if (prev && dict.length < 4096) dict.push([...prev, entry[0]!]);
      if (dict.length === 1 << size && size < 12) size++;
      prev = entry;
    }
    expect(pixels).toHaveLength(width * height);
    pixels.forEach((v, i) => {
      if (v !== transparent) screen[i] = [...gif.subarray(table + v * 3, table + v * 3 + 3)].join();
    });
    frames.push([...screen]);
  }
  expect(p).toBe(gif.length);
  return { width, height, frames };
}

const COLOURS = Array.from({ length: 200 }, (_, i) => [
  ((i % 6) * 40) | 4,
  ((Math.floor(i / 6) % 6) * 40) | 4,
  (Math.floor(i / 36) * 40) | 4,
]);

/** Deterministic noise, or flat colour, as RGBA. */
function image(size: number, pick: (i: number) => number): Uint8Array {
  const px = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) px.set([...COLOURS[pick(i)]!, 255], i * 4);
  return px;
}
const colours = (px: Uint8Array): string[] =>
  Array.from({ length: px.length / 4 }, (_, i) => [...px.subarray(i * 4, i * 4 + 3)].join());

describe('GifEncoder', () => {
  it('round-trips noisy, flat and unchanged frames through an independent decoder', () => {
    let seed = 1;
    const noise = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16;
    const frames = [
      image(120, () => noise() % 200), // overflows the 4096-code table several times
      image(120, (i) => (i < 900 ? 3 : 7)),
      image(120, (i) => (i < 900 ? 3 : 7)),
      image(120, (i) => i % 200),
    ];
    const gif = new GifEncoder(120, 120, 7, buildGifPalette(frames));
    for (const f of frames) gif.addFrame(f);
    const bytes = gif.finish();

    expect(String.fromCharCode(...bytes.subarray(0, 6))).toBe('GIF89a');
    const out = decode(bytes);
    expect([out.width, out.height]).toEqual([120, 120]);
    expect(out.frames).toEqual(frames.map(colours));
  });

  it('decodes at every length, so code widths change at the right moment', () => {
    for (let size = 1; size <= 80; size++) {
      const frame = image(size, (i) => (i * i * 7 + i) % 200);
      const gif = new GifEncoder(size, size, 7, buildGifPalette([frame]));
      gif.addFrame(frame);
      expect(decode(gif.finish()).frames[0]).toEqual(colours(frame));
    }
  });

  it('rejects frames and palettes of the wrong size', () => {
    expect(() => new GifEncoder(2, 2, 7, [])).toThrow();
    expect(() => new GifEncoder(2, 2, 7, [[0, 0, 0]]).addFrame(new Uint8Array(4))).toThrow();
  });
});

describe('buildGifPalette', () => {
  it('keeps at most 255 colours, most used first', () => {
    const px = new Uint8Array(4 * 1000);
    for (let i = 0; i < 1000; i++)
      px.set(i < 500 ? [8, 16, 24, 255] : [i, i * 8, i * 3, 255], i * 4);
    const palette = buildGifPalette([px]);
    expect(palette.length).toBeLessThanOrEqual(255);
    expect(palette[0]).toEqual([8, 16, 24]);
  });
});
