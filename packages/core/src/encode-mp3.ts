/**
 * MP3 encoder using the vendored `@breezystack/lamejs` (a maintained, ESM/typed lamejs fork;
 * LGPL-3.0). Bundled locally — no CDN at runtime, works fully offline (see ADR-0003).
 *
 * Pure: takes Float32 channel data and returns MP3 bytes. 128 kbps, 1152-sample blocks per §4.
 */

import { Mp3Encoder } from '@breezystack/lamejs';

/** Default MP3 bitrate, per §4. */
export const MP3_BITRATE_KBPS = 128;
/** lamejs MP3 frame block size. */
export const MP3_BLOCK_SIZE = 1152;

function floatToInt16(channel: Float32Array): Int16Array {
  const out = new Int16Array(channel.length);
  for (let i = 0; i < channel.length; i++) {
    const s = Math.max(-1, Math.min(1, channel[i]!));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

/**
 * Encode MP3 from per-channel Float32 data. Mono encodes the single channel; any other count
 * encodes the first two channels as stereo. Returns the concatenated MP3 byte stream.
 */
export function encodeMp3(
  channels: readonly Float32Array[],
  sampleRate: number,
  kbps: number = MP3_BITRATE_KBPS,
): Uint8Array {
  const numChannels = channels.length;
  if (numChannels === 0) throw new Error('encodeMp3: at least one channel is required');

  const stereo = numChannels >= 2;
  const left = floatToInt16(channels[0]!);
  const right = stereo ? floatToInt16(channels[1]!) : left;
  const frames = left.length;

  const encoder = new Mp3Encoder(stereo ? 2 : 1, sampleRate, kbps);
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < frames; i += MP3_BLOCK_SIZE) {
    const l = left.subarray(i, i + MP3_BLOCK_SIZE);
    const buf = stereo
      ? encoder.encodeBuffer(l, right.subarray(i, i + MP3_BLOCK_SIZE))
      : encoder.encodeBuffer(l);
    if (buf.length > 0) chunks.push(new Uint8Array(buf));
  }
  const tail = encoder.flush();
  if (tail.length > 0) chunks.push(new Uint8Array(tail));

  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** True if the bytes begin with a valid MPEG audio frame sync (0xFFE…). */
export function hasMp3FrameSync(bytes: Uint8Array): boolean {
  // Skip a leading ID3 tag if present.
  let i = 0;
  if (bytes.length >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const size =
      ((bytes[6]! & 0x7f) << 21) |
      ((bytes[7]! & 0x7f) << 14) |
      ((bytes[8]! & 0x7f) << 7) |
      (bytes[9]! & 0x7f);
    i = 10 + size;
  }
  return bytes.length > i + 1 && bytes[i] === 0xff && (bytes[i + 1]! & 0xe0) === 0xe0;
}
