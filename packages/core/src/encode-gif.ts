/**
 * Looping GIF89a encoder — hand-rolled like the WAV and MIDI encoders, so exports need no library.
 * One shared 255-colour palette; pixels that did not change since the last frame are written as
 * the transparent index, which keeps flat artwork small. Pure: RGBA pixels in, bytes out.
 */

type Rgb = readonly [number, number, number];
type Pixels = Uint8Array | Uint8ClampedArray;

/** Palette slot 255 is reserved for "same as the previous frame". */
const TRANSPARENT = 255;
const MIN_CODE_SIZE = 8;
const CLEAR = 256;
const END = 257;
const MAX_CODES = 4096;

const bin = (r: number, g: number, b: number): number =>
  ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

/** The most used colours (averaged within 5-bit bins) across some sample frames. */
export function buildGifPalette(frames: readonly Pixels[]): Rgb[] {
  const bins = new Map<number, [number, number, number, number]>();
  for (const px of frames) {
    for (let i = 0; i + 3 < px.length; i += 4) {
      const key = bin(px[i]!, px[i + 1]!, px[i + 2]!);
      const sum = bins.get(key) ?? [0, 0, 0, 0];
      sum[0] += px[i]!;
      sum[1] += px[i + 1]!;
      sum[2] += px[i + 2]!;
      sum[3] += 1;
      bins.set(key, sum);
    }
  }
  return [...bins.values()]
    .sort((a, b) => b[3] - a[3])
    .slice(0, TRANSPARENT)
    .map(([r, g, b, n]) => [Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
}

export class GifEncoder {
  private out = new Uint8Array(1 << 16);
  private length = 0;
  private previous: Uint8Array | null = null;
  /** Nearest palette index per 5-bit colour bin; -1 = not looked up yet. */
  private readonly nearest = new Int16Array(1 << 15).fill(-1);

  /** `delayCs` is the time per frame in hundredths of a second. */
  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly delayCs: number,
    private readonly palette: readonly Rgb[],
  ) {
    if (palette.length === 0 || palette.length > TRANSPARENT) {
      throw new Error('GIF palette must hold 1 to 255 colours');
    }
    this.ascii('GIF89a');
    this.u16(width);
    this.u16(height);
    this.bytes(0xf7, 0, 0); // global table of 256 colours
    for (let i = 0; i < 256; i++) this.bytes(...(palette[i] ?? [0, 0, 0]));
    this.bytes(0x21, 0xff, 11);
    this.ascii('NETSCAPE2.0');
    this.bytes(3, 1, 0, 0, 0); // loop forever
  }

  /** Append one frame of RGBA pixels (alpha is ignored). */
  addFrame(rgba: Pixels): void {
    const count = this.width * this.height;
    if (rgba.length !== count * 4) throw new Error('GIF frame has the wrong size');
    const full = new Uint8Array(count);
    const pixels = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const color = this.indexOf(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!);
      full[i] = color;
      pixels[i] = this.previous?.[i] === color ? TRANSPARENT : color;
    }
    this.previous = full;

    this.bytes(0x21, 0xf9, 4, 0x05); // keep the frame in place, with a transparent index
    this.u16(this.delayCs);
    this.bytes(TRANSPARENT, 0, 0x2c);
    this.u16(0);
    this.u16(0);
    this.u16(this.width);
    this.u16(this.height);
    this.bytes(0);
    this.lzw(pixels);
  }

  finish(): Uint8Array {
    this.bytes(0x3b);
    return this.out.slice(0, this.length);
  }

  private indexOf(r: number, g: number, b: number): number {
    const key = bin(r, g, b);
    const known = this.nearest[key]!;
    if (known >= 0) return known;
    // Measure from the middle of the bin, so the answer never depends on which pixel came first.
    const [cr, cg, cb] = [(r & 0xf8) + 4, (g & 0xf8) + 4, (b & 0xf8) + 4];
    let best = 0;
    let distance = Infinity;
    this.palette.forEach((p, i) => {
      const d = (p[0] - cr) ** 2 + (p[1] - cg) ** 2 + (p[2] - cb) ** 2;
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    this.nearest[key] = best;
    return best;
  }

  private lzw(pixels: Uint8Array): void {
    const block = new Uint8Array(255);
    let blockLength = 0;
    let bits = 0;
    let bitCount = 0;
    const flush = (): void => {
      this.bytes(blockLength);
      for (let i = 0; i < blockLength; i++) this.bytes(block[i]!);
      blockLength = 0;
    };
    const put = (byte: number): void => {
      block[blockLength++] = byte;
      if (blockLength === 255) flush();
    };

    let codeSize = MIN_CODE_SIZE + 1;
    let next = END + 1;
    let codes = new Map<number, number>();
    const emit = (code: number): void => {
      bits |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        put(bits & 255);
        bits >>>= 8;
        bitCount -= 8;
      }
    };

    this.bytes(MIN_CODE_SIZE);
    emit(CLEAR);
    let current = pixels[0]!;
    for (let i = 1; i < pixels.length; i++) {
      const pixel = pixels[i]!;
      const key = (current << 8) | pixel;
      const code = codes.get(key);
      if (code !== undefined) {
        current = code;
        continue;
      }
      emit(current);
      if (next === MAX_CODES) {
        emit(CLEAR);
        codes = new Map();
        next = END + 1;
        codeSize = MIN_CODE_SIZE + 1;
      } else {
        if (next === 1 << codeSize) codeSize++;
        codes.set(key, next++);
      }
      current = pixel;
    }
    emit(current);
    // The decoder has just added its own next code, so it may already read one bit wider.
    if (next === 1 << codeSize && codeSize < 12) codeSize++;
    emit(END);
    if (bitCount > 0) put(bits & 255);
    if (blockLength > 0) flush();
    this.bytes(0);
  }

  private bytes(...values: number[]): void {
    if (this.length + values.length > this.out.length) {
      const grown = new Uint8Array(this.out.length * 2);
      grown.set(this.out);
      this.out = grown;
    }
    for (const value of values) this.out[this.length++] = value;
  }

  private u16(value: number): void {
    this.bytes(value & 255, value >> 8);
  }

  private ascii(text: string): void {
    for (const char of text) this.bytes(char.charCodeAt(0));
  }
}
