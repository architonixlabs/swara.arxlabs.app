/**
 * Offline render path — renders a `Score` through `OfflineAudioContext` using the SAME
 * synthesis as the live engine (ADR-0002), so exports match playback. Encodes
 * to WAV/MP3 via the pure `@swara/core` encoders. Deterministic (seeded synth noise).
 */

import type { Score } from '@swara/core';
import { encodeWav, encodeMp3 } from '@swara/core';
import { buildMasterChain, scheduleEvent, type MasterChain } from './synth.js';

/** Export sample rate. */
export const RENDER_SAMPLE_RATE = 44100;
/** Tail appended after the last note so reverb/decay isn't clipped (seconds). */
export const RENDER_TAIL = 2.0;
/** Ringtone fade-out duration on the final pass, per §4 (~1.6 s). */
export const RINGTONE_FADE = 1.6;

function channelsOf(buffer: AudioBuffer): Float32Array[] {
  const chans: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));
  return chans;
}

/** How far ahead of the render position events are added (seconds). */
const SCHEDULE_WINDOW = 1;

/**
 * Render `score`, repeated from each of the `starts` times. Every scheduled voice costs CPU for the
 * rest of the render, so events are added one window ahead instead of all at once.
 */
async function render(
  durationSec: number,
  score: Score,
  starts: readonly number[],
  finish?: (chain: MasterChain) => void,
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.ceil(durationSec * RENDER_SAMPLE_RATE));
  const ctx = new OfflineAudioContext(2, length, RENDER_SAMPLE_RATE);
  const chain = buildMasterChain(ctx, ctx.destination, score.level);
  const pending = starts
    .flatMap((start) => score.events.map((ev) => ({ ev, at: start + ev.time })))
    .sort((a, b) => a.at - b.at);
  let next = 0;
  const scheduleUntil = (time: number): void => {
    for (; next < pending.length && pending[next]!.at < time; next++) {
      const { ev, at } = pending[next]!;
      scheduleEvent(ctx, chain, ev, at);
    }
  };

  // Firefox cannot suspend an offline render, so there everything is scheduled up front.
  const canSuspend = typeof ctx.suspend === 'function';
  scheduleUntil(canSuspend ? 2 * SCHEDULE_WINDOW : Infinity);
  if (canSuspend) {
    for (let time = SCHEDULE_WINDOW; time < durationSec; time += SCHEDULE_WINDOW) {
      void ctx.suspend(time).then(() => {
        scheduleUntil(time + 2 * SCHEDULE_WINDOW);
        return ctx.resume();
      });
    }
  }
  finish?.(chain);
  return ctx.startRendering();
}

/** Total seconds a single-pass render occupies (one pass + decay tail). */
export function singlePassDuration(score: Score): number {
  return score.durationSec + RENDER_TAIL;
}

/** Render one pass (+ tail) to an AudioBuffer — the soundtrack shared by WAV/MP3/video. */
export async function renderScoreBuffer(score: Score): Promise<AudioBuffer> {
  return render(singlePassDuration(score), score, [0]);
}

/** Render one pass (+ tail) to interleaved channel data. */
export async function renderScorePcm(score: Score): Promise<Float32Array[]> {
  return channelsOf(await renderScoreBuffer(score));
}

/** Render one pass to a WAV byte buffer. */
export async function exportWav(score: Score): Promise<Uint8Array> {
  return encodeWav(await renderScorePcm(score), RENDER_SAMPLE_RATE);
}

/** Render one pass to an MP3 byte buffer (128 kbps). */
export async function exportMp3(score: Score): Promise<Uint8Array> {
  return encodeMp3(await renderScorePcm(score), RENDER_SAMPLE_RATE);
}

/**
 * Render a ringtone: repeat the pass to fill `seconds`, then fade out the final ~1.6 s on the
 * master output gain (per §4), and encode to MP3.
 */
export async function exportRingtone(score: Score, seconds: number): Promise<Uint8Array> {
  if (score.durationSec <= 0) throw new Error('exportRingtone: empty score');

  // Fill the target length with whole passes.
  const starts: number[] = [];
  for (let start = 0; start < seconds; start += score.durationSec) starts.push(start);

  const buffer = await render(seconds, score, starts, (chain) => {
    // Graceful fade-out over the final RINGTONE_FADE seconds on the output gain.
    const g = chain.output.gain;
    const fadeStart = Math.max(0, seconds - RINGTONE_FADE);
    g.setValueAtTime(1, fadeStart);
    g.linearRampToValueAtTime(0, seconds);
  });

  return encodeMp3(channelsOf(buffer), RENDER_SAMPLE_RATE);
}
