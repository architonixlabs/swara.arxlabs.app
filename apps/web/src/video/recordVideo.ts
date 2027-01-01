/**
 * Video export — a portrait (9:16) clip of the melodic circuit, or of the greeting
 * (scene, flower and words), moving in time with the tune, for WhatsApp Status / Reels / Shorts. Recorded locally with `MediaRecorder`; nothing is uploaded.
 *
 * The soundtrack is the SAME deterministic offline render as the WAV export (ADR-0002), played
 * silently into a `MediaStreamAudioDestinationNode` — so the video sounds exactly like the file.
 * The frames are drawn against that audio clock. Container/codec bytes are the browser encoder's
 * and are not deterministic (ADR-0008).
 */

import {
  mixVoice,
  paintGreetingCard,
  sceneEnergy,
  STILL_CLOCK,
  voiceStart,
  type GreetingCard,
  type NoteStep,
  type Score,
  type Sequence,
  type ToneEvent,
} from '@swara/core';
import type { VoiceClip } from '../audio/voice.js';
import { renderScoreBuffer } from '../audio/offlineRender.js';
import type { DepthStage } from '../viz/depth/DepthStage.js';
import { gardenFor, loadFlowerFont } from '../viz/portrait.js';

export const VIDEO_WIDTH = 720;
export const VIDEO_HEIGHT = 1280;
const FPS = 30;

export interface VideoFormat {
  readonly mimeType: string;
  readonly ext: 'mp4' | 'webm';
}

/** MP4 first (WhatsApp/Instagram accept it everywhere), then WebM. */
const CANDIDATES: readonly VideoFormat[] = [
  { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
  { mimeType: 'video/mp4', ext: 'mp4' },
  { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { mimeType: 'video/webm', ext: 'webm' },
];

/** The best recordable format on this device, or null when video export is unavailable. */
export function videoFormat(): VideoFormat | null {
  if (typeof MediaRecorder === 'undefined' || typeof document === 'undefined') return null;
  if (typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  return CANDIDATES.find((c) => MediaRecorder.isTypeSupported(c.mimeType)) ?? null;
}

export interface VideoText {
  /** Headline under the wordmark: a gift title, or the tagline. */
  readonly headline: string;
  /** The tune's display name. */
  readonly name: string;
  readonly message?: string | undefined;
}

const notesOf = (seq: Sequence): NoteStep[] =>
  seq.steps.filter((s): s is NoteStep => s.kind === 'note');

const FONT_STACK = 'Nunito, system-ui, sans-serif';

/** Shrink a font until `text` fits `maxWidth` (never below `min`). */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: string,
  size: number,
  min: number,
  maxWidth: number,
): void {
  let px = size;
  ctx.font = `${weight} ${px}px ${FONT_STACK}`;
  while (px > min && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = `${weight} ${px}px ${FONT_STACK}`;
  }
}

const clip = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

interface Frame {
  readonly ctx: CanvasRenderingContext2D;
  readonly score: Score;
  readonly lead: Sequence;
  readonly partner: Sequence | undefined;
  readonly text: VideoText;
  readonly cues: readonly ToneEvent[];
}

/** Draw one frame at `t` seconds into the soundtrack. */
function drawFrame({ ctx, score, lead, partner, text, cues }: Frame, t: number): void {
  const W = VIDEO_WIDTH;
  const H = VIDEO_HEIGHT;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#07090c');
  bg.addColorStop(1, '#0c1a2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, 640);
  glow.addColorStop(0, 'rgba(108,92,231,0.35)');
  glow.addColorStop(1, 'rgba(108,92,231,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  const wm = ctx.createLinearGradient(180, 0, 540, 0);
  wm.addColorStop(0, '#25d6b0');
  wm.addColorStop(0.6, '#8b7bff');
  wm.addColorStop(1, '#ff7a9c');
  ctx.fillStyle = wm;
  ctx.font = '700 104px Fredoka, system-ui, sans-serif';
  ctx.fillText('SWARA', W / 2, 96);

  ctx.fillStyle = '#ff7a9c';
  fitFont(ctx, text.headline, '700', 34, 22, W - 96);
  ctx.fillText(text.headline, W / 2, 232);

  ctx.fillStyle = '#f4f7fb';
  const name = clip(text.name, 40);
  fitFont(ctx, name, '800', 64, 30, W - 96);
  ctx.fillText(name, W / 2, 300);

  if (text.message) {
    ctx.fillStyle = '#aebed2';
    const msg = `“${clip(text.message, 60)}”`;
    fitFont(ctx, msg, 'italic 600', 30, 20, W - 96);
    ctx.fillText(msg, W / 2, 400);
  }

  // The circuit, lighting up as the song reaches each note.
  const r = { x: 56, y: 500, w: W - 112, h: 420 };
  const ln = notesOf(lead);
  const dn = partner ? notesOf(partner) : [];
  const all = [...ln, ...dn];
  const totalUnits = Math.max(lead.totalUnits, partner?.totalUnits ?? 0);
  let activeChar = '';
  if (all.length > 0 && totalUnits > 0) {
    const lo = Math.min(...all.map((n) => n.midi)) - 1;
    const hi = Math.max(...all.map((n) => n.midi)) + 1;
    const span = Math.max(1, hi - lo);
    const pos = (n: NoteStep): { x: number; y: number } => ({
      x: r.x + ((n.startUnit + n.units / 2) / totalUnits) * r.w,
      y: r.y + ((hi - n.midi) / span) * r.h,
    });

    const sounded = cues.filter((c) => c.time <= t);
    const lit = new Set(sounded.map((c) => c.stepIndex));
    const current = sounded[sounded.length - 1];
    const ringing = current && t < current.time + current.duration + 0.12 ? current : undefined;

    // Duet voice, dashed violet.
    if (dn.length > 0) {
      ctx.strokeStyle = '#9d8cff';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      dn.forEach((n, i) => {
        const p = pos(n);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    const steps = lead.steps;
    const pts = ln.map(pos);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const on = lit.has(steps.indexOf(ln[i]!));
      const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, '#1abc9c');
      g.addColorStop(1, '#6c5ce7');
      ctx.strokeStyle = g;
      ctx.lineWidth = on ? 4 : 2;
      ctx.globalAlpha = on ? 0.95 : 0.22;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ln.forEach((n, i) => {
      const p = pts[i]!;
      const stepIndex = steps.indexOf(n);
      const on = lit.has(stepIndex);
      const active = ringing?.stepIndex === stepIndex;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (n.units >= 2 ? 11 : 8) * (active ? 1.6 : 1), 0, Math.PI * 2);
      ctx.fillStyle = active ? '#ff7a9c' : on ? '#2bd4b4' : '#1a3a44';
      ctx.shadowColor = active ? '#ff7a9c' : '#1abc9c';
      ctx.shadowBlur = active ? 28 : on ? 10 : 0;
      ctx.fill();
      ctx.shadowBlur = 0;
      if (active) activeChar = n.source ?? n.char;
    });

    // Playhead.
    const units = Math.min(totalUnits, t / score.unit);
    const px = r.x + (units / totalUnits) * r.w;
    const ph = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    ph.addColorStop(0, 'rgba(255,122,156,0)');
    ph.addColorStop(0.5, 'rgba(255,122,156,0.55)');
    ph.addColorStop(1, 'rgba(255,122,156,0)');
    ctx.fillStyle = ph;
    ctx.fillRect(px - 1.5, r.y - 20, 3, r.h + 40);
  }

  // The glyph being sung, large.
  if (activeChar.trim()) {
    ctx.fillStyle = '#ff7a9c';
    ctx.font = `800 132px ${FONT_STACK}`;
    ctx.fillText(activeChar, W / 2, 960);
  }

  ctx.fillStyle = '#6b7a8d';
  ctx.font = '400 24px "JetBrains Mono", monospace';
  ctx.fillText('make yours · swara.arxlabs.app', W / 2, H - 80);
  ctx.textAlign = 'left';
}

type Recording = Promise<{ bytes: Uint8Array; format: VideoFormat }>;

/** Record the tune as a video of the melodic circuit. */
export function recordTuneVideo(
  score: Score,
  lead: Sequence,
  partner: Sequence | undefined,
  text: VideoText,
  onProgress?: (fraction: number) => void,
): Recording {
  const cues = score.events
    .filter(
      (e): e is ToneEvent => e.type === 'melody' && e.voice !== 2 && e.stepIndex !== undefined,
    )
    .sort((a, b) => a.time - b.time);
  return recordVideo(
    score,
    (ctx, t) => drawFrame({ ctx, score, lead, partner, text, cues }, t),
    onProgress,
  );
}

/** Record the greeting as a video: its scene, its flower opening note by note, and its words. */
export async function recordGreetingVideo(
  score: Score,
  card: GreetingCard,
  voice: VoiceClip | null,
  onProgress?: (fraction: number) => void,
  depth: DepthStage | null = null,
): Recording {
  await loadFlowerFont();
  const beats = score.events.filter((e) => e.type === 'drum' && e.accent).map((e) => e.time);
  return recordVideo(
    score,
    (ctx, t) => {
      const moment = {
        clock: STILL_CLOCK + t,
        energy: sceneEnergy(beats, score.sections, t),
        beat: t / (2 * score.unit),
      };
      const garden = gardenFor(ctx, VIDEO_WIDTH, VIDEO_HEIGHT, card, depth, moment, t);
      paintGreetingCard(ctx, VIDEO_WIDTH, VIDEO_HEIGHT, card, moment, { t }, garden);
    },
    onProgress,
    voice,
  );
}

/** Lay a spoken wish over the soundtrack. */
function withVoice(music: AudioBuffer, score: Score, voice: VoiceClip | null): AudioBuffer {
  if (!voice) return music;
  const rate = music.sampleRate;
  const channels = Array.from({ length: music.numberOfChannels }, (_, i) =>
    music.getChannelData(i),
  );
  const mixed = mixVoice(channels, voice.samples, voiceStart(score), rate);
  const out = new AudioBuffer({
    length: mixed[0]!.length,
    numberOfChannels: mixed.length,
    sampleRate: rate,
  });
  mixed.forEach((samples, i) => out.getChannelData(i).set(samples));
  return out;
}

/**
 * Record `paint` against the tune's soundtrack. Resolves with the container bytes and format. Real-time: takes as
 * long as the tune plus its reverb tail. `onProgress` receives 0..1.
 */
async function recordVideo(
  score: Score,
  paint: (ctx: CanvasRenderingContext2D, t: number) => void,
  onProgress?: (fraction: number) => void,
  voice: VoiceClip | null = null,
): Recording {
  const format = videoFormat();
  if (!format) throw new Error('Video recording is not supported in this browser');

  const buffer = withVoice(await renderScoreBuffer(score), score, voice);
  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('video: canvas unavailable');
  if (document.fonts?.ready) await document.fonts.ready;

  paint(ctx, 0);

  const audio = new AudioContext();
  try {
    if (audio.state === 'suspended') await audio.resume();
    const dest = audio.createMediaStreamDestination();
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(dest);

    const stream = canvas.captureStream(FPS);
    for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
    const recorder = new MediaRecorder(stream, {
      mimeType: format.mimeType,
      videoBitsPerSecond: 2_500_000,
      audioBitsPerSecond: 128_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start(250);
    const t0 = audio.currentTime + 0.15;
    source.start(t0);
    const duration = buffer.duration;

    await new Promise<void>((resolve) => {
      // A timer (not rAF) keeps frames flowing even if the tab is briefly hidden.
      const timer = setInterval(() => {
        const t = audio.currentTime - t0;
        paint(ctx, Math.max(0, t));
        onProgress?.(Math.min(1, Math.max(0, t / duration)));
        if (t >= duration + 0.1) {
          clearInterval(timer);
          resolve();
        }
      }, 1000 / FPS);
    });

    recorder.stop();
    await stopped;
    for (const track of stream.getTracks()) track.stop();
    const blob = new Blob(chunks, { type: format.mimeType });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), format };
  } finally {
    void audio.close();
  }
}
