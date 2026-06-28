/**
 * Live Web-Audio playback engine. Owns the `AudioContext`, handles the mobile audio-unlock
 * gesture, plays/stops/loops a `Score`, and drives the ribbon highlight via the audio clock.
 */

import type { Score } from '@swara/core';
import { buildMasterChain, scheduleScore, type MasterChain } from './synth.js';

export type StepHighlight = (stepIndex: number | null) => void;

export interface PlayOptions {
  readonly onStep?: StepHighlight;
  /** Highlight for the duet partner voice (voice 2), on the same clock as `onStep`. */
  readonly onPartnerStep?: StepHighlight;
  readonly onEnded?: () => void;
  readonly loop?: boolean;
  /** Lead time before the first note, seconds. */
  readonly lead?: number;
}

export class LiveEngine {
  private ctx: AudioContext | null = null;
  private session: MasterChain | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private _playing = false;

  get isPlaying(): boolean {
    return this._playing;
  }

  /** Create/resume the AudioContext. Must be called from a user gesture on mobile browsers. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  async play(score: Score, opts: PlayOptions = {}): Promise<void> {
    await this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    this.stop();

    this._playing = true;
    const lead = opts.lead ?? 0.12;
    const startAt = ctx.currentTime + lead;
    this.session = buildMasterChain(ctx, ctx.destination);

    this.schedulePass(score, startAt);
    this.armHighlights(score, lead, opts);

    if (opts.loop && score.durationSec > 0) {
      this.armLoop(score, lead, opts);
    } else if (score.durationSec > 0) {
      this.loopTimer = setTimeout(
        () => {
          this._playing = false;
          opts.onStep?.(null);
          opts.onPartnerStep?.(null);
          opts.onEnded?.();
        },
        (lead + score.durationSec + 0.3) * 1000,
      );
    }
  }

  private schedulePass(score: Score, startAt: number): void {
    if (!this.ctx || !this.session) return;
    scheduleScore(this.ctx, score, this.ctx.destination, startAt, this.session);
  }

  private armHighlights(score: Score, lead: number, opts: PlayOptions): void {
    if (!opts.onStep && !opts.onPartnerStep) return;
    for (const ev of score.events) {
      if (ev.type !== 'melody' || ev.stepIndex === undefined) continue;
      const idx = ev.stepIndex;
      const cb = ev.voice === 2 ? opts.onPartnerStep : opts.onStep;
      if (!cb) continue;
      this.timers.push(setTimeout(() => cb(idx), Math.max(0, (lead + ev.time) * 1000)));
    }
  }

  private armLoop(score: Score, lead: number, opts: PlayOptions): void {
    const period = score.durationSec;
    const tick = () => {
      if (!this._playing || !this.ctx || !this.session) return;
      const nextStart = this.ctx.currentTime + 0.05;
      scheduleScore(this.ctx, score, this.ctx.destination, nextStart, this.session);
      // Re-arm highlights for the new pass.
      this.clearStepTimers();
      this.armHighlights(score, 0.05, opts);
      this.loopTimer = setTimeout(tick, period * 1000);
    };
    // First repeat fires one period after the first pass started.
    this.loopTimer = setTimeout(tick, (lead + period) * 1000);
  }

  private clearStepTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }

  /** Stop playback immediately and silence the current session. */
  stop(): void {
    this._playing = false;
    this.clearStepTimers();
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.session && this.ctx) {
      // Silence and detach; scheduled oscillators run out into a disconnected node.
      try {
        this.session.output.gain.cancelScheduledValues(this.ctx.currentTime);
        this.session.output.gain.setValueAtTime(0, this.ctx.currentTime);
        this.session.output.disconnect();
      } catch {
        // already disconnected
      }
      this.session = null;
    }
  }

  /** Release audio resources (call on unmount). */
  async dispose(): Promise<void> {
    this.stop();
    if (this.ctx) {
      await this.ctx.close();
      this.ctx = null;
    }
  }
}
