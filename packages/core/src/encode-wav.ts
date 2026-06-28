/**
 * Pure 16-bit PCM WAV encoder. No DOM, no Web Audio — takes raw Float32 channel data (e.g. from
 * an `OfflineAudioContext` render) and returns canonical RIFF/WAVE bytes. Deterministic.
 */

/** WAV header byte length (canonical PCM). */
export const WAV_HEADER_BYTES = 44;

function clampSample(x: number): number {
  if (x > 1) return 1;
  if (x < -1) return -1;
  return x;
}

/**
 * Encode interleaved 16-bit PCM WAV from per-channel Float32 data.
 * All channels must be the same length. Mono or stereo (any channel count) supported.
 */
export function encodeWav(channels: readonly Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = channels.length;
  if (numChannels === 0) {
    throw new Error('encodeWav: at least one channel is required');
  }
  const frames = channels[0]!.length;
  for (const ch of channels) {
    if (ch.length !== frames) throw new Error('encodeWav: all channels must be the same length');
  }

  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataBytes = frames * blockAlign;
  const buffer = new ArrayBuffer(WAV_HEADER_BYTES + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string): void => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // audio format = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // byte rate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 8 * bytesPerSample, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = WAV_HEADER_BYTES;
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < numChannels; c++) {
      const s = clampSample(channels[c]![f]!);
      // Symmetric 16-bit conversion.
      view.setInt16(offset, Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

/** Number of audio frames a canonical PCM WAV byte buffer encodes (reads the data chunk size). */
export function wavFrameCount(wav: Uint8Array, numChannels: number): number {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const dataBytes = view.getUint32(40, true);
  return dataBytes / (numChannels * 2);
}
