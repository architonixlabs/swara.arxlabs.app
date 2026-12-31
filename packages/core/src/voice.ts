/**
 * A spoken wish over the tune: tidy the recording, then lay it over the music with the music turned
 * down beneath it. Pure sample arithmetic, shared by the video export and its tests.
 */

import type { Score } from './arrangement.js';

/** How loud the music stays while somebody speaks. */
export const DUCK_LEVEL = 0.3;
/** Seconds the music takes to go down and to come back. */
export const DUCK_FADE = 0.18;
/** Speech is brought to this peak, which leaves room for the music under it. */
const SPEECH_PEAK = 0.66;
/** Below this peak there is no voice, only the hiss of a quiet room. */
const SILENCE_PEAK = 0.015;
const PAD_SEC = 0.12;

/** Cut the silence at both ends and bring the voice to one level; null when nobody spoke. */
export function tidyVoice(samples: Float32Array, rate: number): Float32Array | null {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  if (peak < SILENCE_PEAK) return null;
  const heard = peak * 0.08;
  let from = 0;
  let to = samples.length - 1;
  while (from < to && Math.abs(samples[from]!) < heard) from++;
  while (to > from && Math.abs(samples[to]!) < heard) to--;
  const pad = Math.round(PAD_SEC * rate);
  from = Math.max(0, from - pad);
  to = Math.min(samples.length, to + 1 + pad);
  const fade = Math.max(1, Math.min(pad, Math.floor((to - from) / 2)));
  const out = new Float32Array(to - from);
  for (let i = 0; i < out.length; i++) {
    const edge = Math.min(1, i / fade, (out.length - 1 - i) / fade);
    out[i] = samples[from + i]! * (SPEECH_PEAK / peak) * edge;
  }
  return out;
}

/** The voice enters with the occasion's melody; a tune without one is heard out first. */
export function voiceStart(score: Score): number {
  return score.sections?.find((s) => s.kind === 'wish')?.time ?? score.durationSec;
}

/** The music's level at `t` when somebody speaks from `start` to `end`. */
export function duckLevel(t: number, start: number, end: number): number {
  const down = Math.min(1, Math.max(0, (t - (start - DUCK_FADE)) / DUCK_FADE));
  const up = Math.min(1, Math.max(0, (t - end) / DUCK_FADE));
  return 1 - (1 - DUCK_LEVEL) * (down - up);
}

/** Lay `voice` over every channel of `music` from `start` seconds; longer if the voice runs past. */
export function mixVoice(
  music: readonly Float32Array[],
  voice: Float32Array,
  start: number,
  rate: number,
): Float32Array[] {
  const at = Math.max(0, Math.round(start * rate));
  const end = start + voice.length / rate;
  return music.map((channel) => {
    const out = new Float32Array(Math.max(channel.length, at + voice.length));
    for (let i = 0; i < out.length; i++) {
      const m = (channel[i] ?? 0) * duckLevel(i / rate, start, end);
      const v = i >= at ? (voice[i - at] ?? 0) : 0;
      out[i] = Math.min(0.99, Math.max(-0.99, m + v));
    }
    return out;
  });
}
