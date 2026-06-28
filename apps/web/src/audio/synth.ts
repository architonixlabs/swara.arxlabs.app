/**
 * Web-Audio synthesis of a `Score` (per ADR-0002 this lives in `web`, not `core`).
 *
 * `scheduleScore` works against any `BaseAudioContext`, so the live `AudioContext` engine and
 * the offline `OfflineAudioContext` renderer (LOOP 4) produce identical audio. Instrument
 * envelopes and the master chain follow CLAUDE.md §4.
 */

import type { Score, ToneEvent, DrumEvent, Instrument } from '@swara/core';

/** Reverb send level (dry + wet), per §4 (~0.22). */
const REVERB_SEND = 0.22;
/** Master bus gain, per §4 (~0.82). */
const MASTER_GAIN = 0.82;
/** Generated impulse-response length in seconds, per §4 (~1.8). */
const IMPULSE_SECONDS = 1.8;

/**
 * Seeded PRNG (mulberry32). Determinism is sacred (§0): identical input + settings must produce
 * identical audio bytes, so the reverb impulse and drum noise use fixed seeds rather than
 * `Math.random()`. The result is a stable, byte-reproducible offline render.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const IMPULSE_SEED = 0x53574152; // "SWAR"
const NOISE_SEED = 0x4e4f4953; // "NOIS"

export interface MasterChain {
  /** Mix bus — voices connect here (dry). */
  readonly bus: GainNode;
  /** Convolver input — voices send here (wet). */
  readonly reverbInput: ConvolverNode;
  /** Final output gain; ringtone fades automate this (per §4). */
  readonly output: GainNode;
}

/**
 * Soft-limiter curve for a deterministic, memoryless compressor substitute.
 *
 * §4 specifies a DynamicsCompressorNode, but Chrome's compressor is NOT bit-reproducible across
 * offline renders (it is a known audio-fingerprinting source). §0 makes determinism *sacred* and
 * overrides §4, so we use a tanh soft-limiter: same gentle peak control, byte-identical output,
 * and identical for live and offline (per ADR-0002 / ADR-0003).
 */
function makeSoftLimitCurve(amount = 1.8): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / k;
  }
  return curve;
}

function makeImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(seconds * rate));
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const rng = mulberry32(IMPULSE_SEED + ch);
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      // Seeded white noise with exponential decay → a stable, reproducible reverb tail.
      data[i] = (rng() * 2 - 1) * (1 - i / length) ** 2.2;
    }
  }
  return impulse;
}

function makeNoiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(seconds * rate));
  const buf = ctx.createBuffer(1, length, rate);
  const data = buf.getChannelData(0);
  const rng = mulberry32(NOISE_SEED);
  for (let i = 0; i < length; i++) data[i] = rng() * 2 - 1;
  return buf;
}

/** Build the master chain: bus → compressor → output → destination, with a reverb return. */
export function buildMasterChain(ctx: BaseAudioContext, destination: AudioNode): MasterChain {
  const output = ctx.createGain();
  output.gain.value = 1; // final output gain (ringtone fade target)

  // Deterministic soft-limiter in place of DynamicsCompressorNode (see makeSoftLimitCurve).
  const limiter = ctx.createWaveShaper();
  limiter.curve = makeSoftLimitCurve();
  limiter.oversample = 'none'; // memoryless → byte-deterministic offline render

  const bus = ctx.createGain();
  bus.gain.value = MASTER_GAIN;

  const reverbInput = ctx.createConvolver();
  reverbInput.buffer = makeImpulse(ctx, IMPULSE_SECONDS);
  const reverbReturn = ctx.createGain();
  reverbReturn.gain.value = 1;

  bus.connect(limiter);
  limiter.connect(output);
  output.connect(destination);
  reverbInput.connect(reverbReturn);
  reverbReturn.connect(bus);

  return { bus, reverbInput, output };
}

interface VoiceRouting {
  readonly amp: GainNode; // envelope target
  readonly out: AudioNode; // post-filter node feeding dry + send
}

function makeVoice(ctx: BaseAudioContext, chain: MasterChain, cutoff: number): VoiceRouting {
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  amp.connect(lp);
  lp.connect(chain.bus); // dry
  const send = ctx.createGain();
  send.gain.value = REVERB_SEND;
  lp.connect(send);
  send.connect(chain.reverbInput); // wet
  return { amp, out: lp };
}

function osc(
  ctx: BaseAudioContext,
  type: OscillatorType,
  freq: number,
  detune = 0,
): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  return o;
}

/** Schedule one melodic/harmonic/chord tone. */
function playTone(ctx: BaseAudioContext, chain: MasterChain, ev: ToneEvent, at: number): void {
  const f = ev.freq;
  const dur = ev.duration;
  const peak = ev.gain;
  const instrument: Instrument = ev.instrument;
  const oscs: OscillatorNode[] = [];
  let cutoff = 8000;
  let attack = 0.005;
  let release = dur;

  switch (instrument) {
    case 'musicbox':
      oscs.push(osc(ctx, 'sine', f), osc(ctx, 'sine', f * 2));
      cutoff = Math.min(9000, f * 8);
      attack = 0.002;
      release = Math.min(1.2, dur + 0.6);
      break;
    case 'pluck':
      oscs.push(osc(ctx, 'triangle', f), osc(ctx, 'sine', f, 6));
      cutoff = Math.min(8200, f * 6);
      attack = 0.004;
      release = Math.min(1.0, dur + 0.4);
      break;
    case 'marimba':
      oscs.push(osc(ctx, 'sine', f), osc(ctx, 'sine', f * 3));
      cutoff = Math.min(7000, f * 5);
      attack = 0.001;
      release = Math.min(0.7, dur + 0.25);
      break;
    case 'bells':
      oscs.push(osc(ctx, 'sine', f), osc(ctx, 'sine', f * 2.76));
      cutoff = Math.min(10000, f * 9);
      attack = 0.003;
      release = Math.min(2.4, dur + 1.6);
      break;
    case 'pad':
      oscs.push(osc(ctx, 'sawtooth', f, -7), osc(ctx, 'sawtooth', f, 7));
      cutoff = Math.min(4200, f * 4);
      attack = Math.min(0.4, dur * 0.5);
      release = dur + 0.5;
      break;
  }

  const voice = makeVoice(ctx, chain, cutoff);
  const g = voice.amp.gain;
  const start = at;
  const end = start + dur;
  g.setValueAtTime(0, start);
  g.linearRampToValueAtTime(peak, start + attack);
  if (instrument === 'pad') {
    g.setValueAtTime(peak, end);
    g.linearRampToValueAtTime(0, end + 0.5);
  } else {
    // Percussive exponential decay.
    g.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.02), start + release);
    g.linearRampToValueAtTime(0, start + release + 0.02);
  }

  for (const o of oscs) {
    o.connect(voice.amp);
    o.start(start);
    o.stop(start + release + 0.1);
  }
}

/** Schedule one drum hit. */
function playDrum(ctx: BaseAudioContext, chain: MasterChain, ev: DrumEvent, at: number): void {
  if (ev.drum === 'kick') {
    const o = osc(ctx, 'sine', 130);
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, at);
    o.frequency.exponentialRampToValueAtTime(48, at + 0.12);
    g.gain.setValueAtTime(1, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
    o.connect(g);
    g.connect(chain.bus);
    o.start(at);
    o.stop(at + 0.24);
    return;
  }
  if (ev.drum === 'snare') {
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(ctx, 0.2);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.7, at);
    ng.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(chain.bus);
    // Short tonal body.
    const body = osc(ctx, 'triangle', 180);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.3, at);
    bg.gain.exponentialRampToValueAtTime(0.001, at + 0.1);
    body.connect(bg);
    bg.connect(chain.bus);
    noise.start(at);
    noise.stop(at + 0.2);
    body.start(at);
    body.stop(at + 0.12);
    return;
  }
  // hat
  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.05);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const g = ctx.createGain();
  const peak = ev.accent ? 0.35 : 0.18;
  g.gain.setValueAtTime(peak, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
  noise.connect(hp);
  hp.connect(g);
  g.connect(chain.bus);
  noise.start(at);
  noise.stop(at + 0.05);
}

/**
 * Schedule an entire score onto `ctx`, mixing into `destination`, beginning at `startTime`
 * (seconds, in `ctx`'s clock). Returns the master chain and the absolute end time.
 */
export function scheduleScore(
  ctx: BaseAudioContext,
  score: Score,
  destination: AudioNode,
  startTime = 0,
  chain: MasterChain = buildMasterChain(ctx, destination),
): { chain: MasterChain; endTime: number } {
  for (const ev of score.events) {
    const at = startTime + ev.time;
    if (ev.type === 'drum') playDrum(ctx, chain, ev, at);
    else playTone(ctx, chain, ev, at);
  }
  return { chain, endTime: startTime + score.durationSec };
}
