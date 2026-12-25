/**
 * Paints the sound portrait (the model lives in `@swara/core`): the flower itself, plus its
 * exports as a PNG and a looping GIF. The same painter serves the screen, both files and the
 * flower video, so what you save is what you saw (ADR-0012).
 */

import {
  buildGifPalette,
  GifEncoder,
  type Instrument,
  type Portrait,
  type PortraitRing,
  type ScaleName,
} from '@swara/core';
import { canvasToPng } from './canvasPng.js';

export interface FlowerPalette {
  readonly ground: string;
  /** Low notes to high notes. */
  readonly petals: readonly [string, string, string, string, string];
  readonly spark: string;
}

const MOONLIT: FlowerPalette = {
  ground: '#10143a',
  petals: ['#5b6ee1', '#8b7bff', '#b9c4ff', '#3a9bd9', '#e9ecff'],
  spark: '#ffd166',
};
const SUNRISE: FlowerPalette = {
  ground: '#4a1638',
  petals: ['#ff7a59', '#ffb347', '#ff5c8a', '#ffd98a', '#c93a6b'],
  spark: '#fff1c9',
};
const LOFI: FlowerPalette = {
  ground: '#2b1a2e',
  petals: ['#e28f6c', '#b4688f', '#f2c48d', '#6f5a9e', '#f7e3cf'],
  spark: '#ffd9a0',
};
const MUSIC_BOX: FlowerPalette = {
  ground: '#0f3b44',
  petals: ['#25d6b0', '#8ff0dc', '#ff9db5', '#fff0f3', '#3fa7c4'],
  spark: '#ffd166',
};
const CINEMATIC: FlowerPalette = {
  ground: '#14261c',
  petals: ['#d9a441', '#3f8f6b', '#f1dfae', '#8c5a2b', '#7cc3a0'],
  spark: '#fff3cf',
};
const FESTIVAL: FlowerPalette = {
  ground: '#3b0f52',
  petals: ['#ff3d81', '#ffb400', '#25d6b0', '#8b7bff', '#ff7a45'],
  spark: '#ffffff',
};
const RAGA_DAWN: FlowerPalette = {
  ground: '#541a1a',
  petals: ['#ff9933', '#e8472b', '#ffd166', '#ffefd0', '#d81e5b'],
  spark: '#ffffff',
};
const EVENING: FlowerPalette = {
  ground: '#0c2f3a',
  petals: ['#ff8f70', '#1fa6a0', '#f7c59f', '#146b83', '#ffe3c2'],
  spark: '#ffd166',
};

const BY_SCALE: Readonly<Record<ScaleName, FlowerPalette>> = {
  'pentatonic-major': MUSIC_BOX,
  'pentatonic-minor': LOFI,
  major: SUNRISE,
  minor: LOFI,
  dorian: CINEMATIC,
  lydian: SUNRISE,
  hirajoshi: MOONLIT,
  blues: MOONLIT,
  bhupali: FESTIVAL,
  yaman: EVENING,
  bhairav: RAGA_DAWN,
  bhairavi: RAGA_DAWN,
  kafi: CINEMATIC,
  malkauns: MOONLIT,
  hamsadhwani: FESTIVAL,
};

/** The flower's colours follow the mood, so each vibe has its own. */
export function flowerPalette(scale: ScaleName, instrument: Instrument): FlowerPalette {
  if (scale === 'pentatonic-major' && instrument === 'marimba') return FESTIVAL;
  return BY_SCALE[scale];
}

const TAU = Math.PI * 2;
const FONT_STACK = 'Fredoka, "Nirmala UI", "Noto Sans Devanagari", system-ui, sans-serif';

/** Canvas text does not wait for web fonts by itself. */
export async function loadFlowerFont(): Promise<void> {
  if (document.fonts) await document.fonts.load('600 20px Fredoka').catch(() => []);
}

function petalPath(
  c: CanvasRenderingContext2D,
  base: number,
  tip: number,
  half: number,
  pointed: boolean,
): void {
  const l = tip - base;
  c.beginPath();
  c.moveTo(base, 0);
  if (pointed) {
    c.bezierCurveTo(base + l * 0.25, -half * 1.25, base + l * 0.72, -half * 1.05, tip, 0);
    c.bezierCurveTo(base + l * 0.72, half * 1.05, base + l * 0.25, half * 1.25, base, 0);
  } else {
    c.bezierCurveTo(base + l * 0.3, -half * 0.9, tip, -half * 1.5, tip, 0);
    c.bezierCurveTo(tip, half * 1.5, base + l * 0.3, half * 0.9, base, 0);
  }
  c.closePath();
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** Eases a little past full size, then settles. */
function spring(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const p = x - 1;
  return 1 + 2.7 * p * p * p + 1.7 * p * p;
}

interface FlowerPose {
  /** Seconds into the tune; Infinity (the default) is full bloom. */
  readonly t?: number;
  /** Ring rotation; a whole number is exactly one petal step, so loops close. */
  readonly spin?: number;
  /** 1 = open, 0 = folded away. */
  readonly fade?: number;
}

function paintRing(
  c: CanvasRenderingContext2D,
  ring: PortraitRing,
  palette: FlowerPalette,
  grow: number,
  turn: number,
  ringing: boolean,
): void {
  const step = TAU / ring.petals;
  const tip = ring.base + (ring.tip - ring.base) * grow;
  const length = tip - ring.base;
  const half =
    Math.tan(Math.min(step / 2, 0.6)) *
    (ring.base + ring.tip) *
    0.5 *
    ring.width *
    Math.min(1, grow);
  const fill = ringing ? palette.spark : palette.petals[ring.color]!;
  const inner = palette.petals[ring.inner]!;

  const petal = (width: number, pointed: boolean): void => {
    c.fillStyle = fill;
    c.strokeStyle = palette.ground;
    c.lineWidth = 0.011;
    petalPath(c, ring.base, tip, width, pointed);
    c.fill();
    c.stroke();
  };

  c.save();
  c.rotate(-Math.PI / 2 + turn * step);
  for (let i = 0; i < ring.petals; i++) {
    c.save();
    c.rotate(i * step);
    if (ring.long) {
      petal(half, true);
      c.fillStyle = inner;
      petalPath(c, ring.base + length * 0.32, ring.base + length * 0.86, half * 0.5, true);
      c.fill();
    } else if (ring.shape === 0) {
      petal(half * 0.8, false);
      c.fillStyle = inner;
      dot(c, tip - half * 0.75, 0, Math.min(0.022, half * 0.32));
    } else if (ring.shape === 1) {
      petal(half * 0.55, true);
      c.fillStyle = palette.spark;
      dot(c, tip, 0, 0.013);
    } else if (ring.shape === 2) {
      petal(half, false);
      c.strokeStyle = inner;
      c.lineWidth = 0.009;
      c.beginPath();
      c.moveTo(ring.base + length * 0.3, 0);
      c.lineTo(ring.base + length * 0.85, 0);
      c.stroke();
    } else {
      petal(half * 0.75, true);
      c.rotate(step / 2);
      c.fillStyle = inner;
      dot(c, ring.tip - 0.02, 0, 0.017 * grow);
    }
    c.restore();
  }
  c.restore();
}

/** Paint the flower alone, centred on (x, y). The caller fills the background with `ground`. */
export function paintFlower(
  c: CanvasRenderingContext2D,
  portrait: Portrait,
  palette: FlowerPalette,
  x: number,
  y: number,
  radius: number,
  { t = Infinity, spin = 0, fade = 1 }: FlowerPose = {},
): void {
  const { rings, beats, fold } = portrait;
  c.save();
  c.translate(x, y);
  c.scale(radius, radius);
  c.lineJoin = 'round';

  // Drum strokes ripple through an outer ring of dots.
  let beat = 0;
  if (Number.isFinite(t)) {
    for (const b of beats) if (t >= b && t - b < 0.3) beat = Math.max(beat, 1 - (t - b) / 0.3);
  }
  c.fillStyle = palette.spark;
  for (let i = 0; i < fold * 4; i++) {
    const angle = (i / (fold * 4)) * TAU;
    const size = (i % 4 ? 0.006 : 0.012) * (1 + beat * 0.9);
    dot(c, Math.cos(angle) * 0.985, Math.sin(angle) * 0.985, size);
  }

  // Outer rings first, so earlier notes sit on top.
  let singing: PortraitRing | undefined;
  for (let k = rings.length - 1; k >= 0; k--) {
    const ring = rings[k]!;
    const ringing = t >= ring.time && t < ring.time + Math.max(0.22, ring.duration);
    if (ringing && !singing) singing = ring;
    const grow = spring((t - ring.time) / 0.5) * fade;
    if (grow <= 0.01) continue;
    paintRing(c, ring, palette, grow, ring.turn + spin * (k % 2 ? -1 : 1), ringing);
  }

  // The heart holds the letter being sung, or the first letter at rest.
  c.fillStyle = palette.spark;
  dot(c, 0, 0, 0.128 * (1 + beat * 0.06));
  c.fillStyle = palette.ground;
  dot(c, 0, 0, 0.108);
  c.fillStyle = palette.spark;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.scale(0.01, 0.01);
  c.font = `600 12px ${FONT_STACK}`;
  c.fillText((singing ?? rings[0])?.glyph.toUpperCase() ?? '', 0, 0.9, 19);
  c.restore();
}

/** A square picture: background, flower and, for saved files, the words beneath it. */
export function drawPortrait(
  c: CanvasRenderingContext2D,
  size: number,
  portrait: Portrait,
  palette: FlowerPalette,
  pose: FlowerPose = {},
  caption = '',
): void {
  c.fillStyle = palette.ground;
  c.fillRect(0, 0, size, size);
  paintFlower(
    c,
    portrait,
    palette,
    size / 2,
    caption ? size * 0.445 : size / 2,
    size * (caption ? 0.42 : 0.485),
    pose,
  );
  if (!caption) return;
  const text = caption.length > 48 ? `${caption.slice(0, 47).trimEnd()}…` : caption;
  c.fillStyle = palette.spark;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let px = size * 0.066;
  c.font = `600 ${px}px ${FONT_STACK}`;
  while (c.measureText(text).width > size * 0.9 && px > size * 0.03) {
    px -= size * 0.002;
    c.font = `600 ${px}px ${FONT_STACK}`;
  }
  c.fillText(text, size / 2, size * 0.94, size * 0.94);
}

/** The pose at a point 0..1 of the silent loop: bloom, hold, fold. The ends meet. */
function loopPose(portrait: Portrait, x: number): FlowerPose {
  if (x < 0.62) return { t: (x / 0.62) * (portrait.bloomSec + 0.05), spin: x };
  if (x < 0.88) return { spin: x };
  return { spin: x, fade: Math.pow(1 - (x - 0.88) / 0.12, 1.6) };
}

function squareContext(size: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('portrait: canvas unavailable');
  return c;
}

export const PORTRAIT_PNG_SIZE = 1080;
export const PORTRAIT_GIF_SIZE = 400;
export const PORTRAIT_GIF_FRAMES = 60;
/** Hundredths of a second per GIF frame. */
const GIF_DELAY = 7;

export async function renderPortraitPng(
  portrait: Portrait,
  palette: FlowerPalette,
  caption: string,
): Promise<Uint8Array> {
  await loadFlowerFont();
  const c = squareContext(PORTRAIT_PNG_SIZE);
  drawPortrait(c, PORTRAIT_PNG_SIZE, portrait, palette, {}, caption);
  return canvasToPng(c.canvas);
}

/** Encode the looping GIF, handing control back after each frame so the page stays responsive. */
export async function renderPortraitGif(
  portrait: Portrait,
  palette: FlowerPalette,
  caption: string,
  onProgress?: (fraction: number) => void,
): Promise<Uint8Array> {
  await loadFlowerFont();
  const size = PORTRAIT_GIF_SIZE;
  const c = squareContext(size);
  const frame = (x: number): Uint8ClampedArray => {
    drawPortrait(c, size, portrait, palette, loopPose(portrait, x), caption);
    return c.getImageData(0, 0, size, size).data;
  };
  const colours = buildGifPalette([0.05, 0.2, 0.35, 0.5, 0.75, 0.94].map(frame));
  const gif = new GifEncoder(size, size, GIF_DELAY, colours);
  for (let i = 0; i < PORTRAIT_GIF_FRAMES; i++) {
    gif.addFrame(frame(i / PORTRAIT_GIF_FRAMES));
    onProgress?.((i + 1) / PORTRAIT_GIF_FRAMES);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return gif.finish();
}
