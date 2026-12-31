/**
 * Live Web-Audio playback engine. Owns the `AudioContext`, handles the mobile audio-unlock
 * gesture, plays/stops/loops a `Score`, and drives the ribbon highlight via the audio clock.
 */

import {
  DUCK_FADE,
  DUCK_LEVEL,
  midiToFreq,
  voiceStart,
  type Instrument,
  type Score,
} from '@swara/core';
import type { VoiceClip } from './voice.js';
import { buildMasterChain, scheduleScore, type MasterChain } from './synth.js';

export type StepHighlight = (stepIndex: number | null) => void;

export interface PlayOptions {
  readonly onStep?: StepHighlight;
  /** Highlight for the duet partner voice (voice 2), on the same clock as `onStep`. */
  readonly onPartnerStep?: StepHighlight;
  readonly onEnded?: () => void;
  readonly loop?: boolean;
  /** A spoken wish to hear over the tune, with the music turned down beneath it. */
  readonly voice?: VoiceClip | null;
  /** Lead time before the first note, seconds. */
  readonly lead?: number;
}

/** A phone can leave `resume()` pending for ever, for example during a call. */
const UNLOCK_TIMEOUT_MS = 4000;

/** Seconds one pass lasts: a voice after the tune is heard to its end. */
function passLength(score: Score, voice: VoiceClip | null | undefined): number {
  if (!voice) return score.durationSec;
  return Math.max(score.durationSec, voiceStart(score) + voice.samples.length / voice.rate);
}

export class LiveEngine {
  private ctx: AudioContext | null = null;
  private session: MasterChain | null = null;
  private voiceOut: GainNode | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private _playing = false;
  /** Audio-clock time at which the current pass of the score began. */
  private passStart = 0;
  /** Invalidates an older async play request when a newer play/stop operation wins. */
  private generation = 0;

  get isPlaying(): boolean {
    return this._playing;
  }

  /** Seconds into the current pass of the score (negative during the lead-in); null when idle. */
  position(): number | null {
    return this._playing && this.ctx ? this.ctx.currentTime - this.passStart : null;
  }

  /** Create/resume the AudioContext. Must be called from a user gesture on mobile browsers. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) throw new Error('Web Audio is not supported by this browser');
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const tooLong = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Audio did not start')), UNLOCK_TIMEOUT_MS);
      });
      try {
        await Promise.race([this.ctx.resume(), tooLong]);
      } finally {
        clearTimeout(timer);
      }
    }
    if (this.ctx.state !== 'running') throw new Error('Audio playback is blocked');
  }

  async play(score: Score, opts: PlayOptions = {}): Promise<boolean> {
    const generation = ++this.generation;
    await this.unlock();
    if (generation !== this.generation) return false;

    const ctx = this.ctx;
    if (!ctx) return false;
    this.stopSession();

    this._playing = true;
    const lead = opts.lead ?? 0.12;
    const startAt = ctx.currentTime + lead;
    this.passStart = startAt;
    this.session = buildMasterChain(ctx, ctx.destination, score.level);

    this.schedulePass(score, startAt);
    this.scheduleVoice(score, startAt, opts.voice);
    this.armHighlights(score, lead, opts);

    if (opts.loop && score.durationSec > 0) {
      this.armLoop(score, lead, opts);
    } else if (score.durationSec > 0) {
      this.loopTimer = setTimeout(
        () => {
          if (generation !== this.generation) return;
          this._playing = false;
          opts.onStep?.(null);
          opts.onPartnerStep?.(null);
          opts.onEnded?.();
        },
        (lead + passLength(score, opts.voice) + 0.3) * 1000,
      );
    }
    return true;
  }

  /**
   * Audition one circuit node without starting the full arrangement. This deliberately shares
   * the live engine, so tapping a node always stops the previous phrase instead of layering an
   * uncontrolled wall of sound.
   */
  async audition(midi: number, instrument: Instrument, duration = 0.32): Promise<void> {
    const generation = ++this.generation;
    await this.unlock();
    if (generation !== this.generation || !this.ctx) return;

    this.stopSession();
    const ctx = this.ctx;
    this.session = buildMasterChain(ctx, ctx.destination);
    const score: Score = {
      durationSec: duration,
      unit: duration,
      measures: 1,
      settings: {
        tempo: 96,
        swing: 0,
        instrument,
        chords: false,
        drums: false,
        harmony: false,
        structure: false,
      },
      events: [
        {
          type: 'melody',
          time: 0,
          duration,
          midi,
          freq: midiToFreq(midi),
          gain: 0.9,
          instrument,
        },
      ],
    };
    this.schedulePass(score, ctx.currentTime + 0.02);
    this.loopTimer = setTimeout(() => {
      if (generation === this.generation) this.stopSession();
    }, 2200);
  }

  private schedulePass(score: Score, startAt: number): void {
    if (!this.ctx || !this.session) return;
    scheduleScore(this.ctx, score, this.ctx.destination, startAt, this.session);
  }

  private scheduleVoice(score: Score, startAt: number, voice: VoiceClip | null | undefined): void {
    if (!voice || !this.ctx || !this.session) return;
    const { ctx, session } = this;
    if (!this.voiceOut) {
      this.voiceOut = ctx.createGain();
      this.voiceOut.connect(ctx.destination);
    }
    const buffer = ctx.createBuffer(1, voice.samples.length, voice.rate);
    buffer.getChannelData(0).set(voice.samples);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.voiceOut);
    const from = startAt + voiceStart(score);
    const to = from + buffer.duration;
    source.start(from);
    const music = session.output.gain;
    music.setValueAtTime(1, Math.max(ctx.currentTime, from - DUCK_FADE));
    music.linearRampToValueAtTime(DUCK_LEVEL, from);
    music.setValueAtTime(DUCK_LEVEL, to);
    music.linearRampToValueAtTime(1, to + DUCK_FADE);
  }

  private armHighlights(score: Score, lead: number, opts: PlayOptions): void {
    if (!opts.onStep && !opts.onPartnerStep) return;
    // While the occasion's own melody plays, no letter is sounding.
    for (const { kind, time } of score.sections ?? []) {
      if (kind !== 'wish' && kind !== 'landing') continue;
      this.timers.push(
        setTimeout(
          () => {
            opts.onStep?.(null);
            opts.onPartnerStep?.(null);
          },
          (lead + time) * 1000,
        ),
      );
    }
    for (const ev of score.events) {
      if (ev.type !== 'melody' || ev.stepIndex === undefined) continue;
      const idx = ev.stepIndex;
      const cb = ev.voice === 2 ? opts.onPartnerStep : opts.onStep;
      if (!cb) continue;
      this.timers.push(setTimeout(() => cb(idx), Math.max(0, (lead + ev.time) * 1000)));
    }
  }

  private armLoop(score: Score, lead: number, opts: PlayOptions): void {
    const period = passLength(score, opts.voice);
    const tick = () => {
      if (!this._playing || !this.ctx || !this.session) return;
      const nextStart = this.ctx.currentTime + 0.05;
      this.passStart = nextStart;
      scheduleScore(this.ctx, score, this.ctx.destination, nextStart, this.session);
      this.scheduleVoice(score, nextStart, opts.voice);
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
    this.generation += 1;
    this.stopSession();
  }

  private stopSession(): void {
    this._playing = false;
    this.clearStepTimers();
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this.voiceOut?.disconnect();
    this.voiceOut = null;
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
