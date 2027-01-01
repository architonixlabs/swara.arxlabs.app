/**
 * Painters shared by the screen, the saved files and the link preview server. They draw through
 * {@link Painter}, the small part of the Canvas 2D interface they need, so `core` still knows
 * nothing about the DOM: whoever calls them brings the canvas (ADR-0015).
 */

import type { Instrument } from './arrangement.js';
import type { Portrait, PortraitRing } from './portrait.js';
import type { ScaleName } from './theory.js';

export interface PainterGradient {
  addColorStop(offset: number, color: string): void;
}

/** Satisfied by a browser canvas context and by the one in `@napi-rs/canvas`. */
export interface Painter {
  // `unknown` because each canvas has its own gradient and pattern types.
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: 'butt' | 'round' | 'square';
  lineJoin: 'bevel' | 'miter' | 'round';
  globalAlpha: number;
  font: string;
  textAlign: 'center' | 'end' | 'left' | 'right' | 'start';
  textBaseline: 'alphabetic' | 'bottom' | 'hanging' | 'ideographic' | 'middle' | 'top';
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, from: number, to: number, back?: boolean): void;
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    turn: number,
    from: number,
    to: number,
  ): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { readonly width: number };
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): PainterGradient;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): PainterGradient;
}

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
export const FLOWER_FONT =
  'Fredoka, "Nirmala UI", "Noto Sans Devanagari", "Noto Sans Oriya", system-ui, sans-serif';

function petalPath(c: Painter, base: number, tip: number, half: number, pointed: boolean): void {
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

function dot(c: Painter, x: number, y: number, r: number): void {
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

export interface FlowerPose {
  /** Seconds into the tune; Infinity (the default) is full bloom. */
  readonly t?: number;
  /** Ring rotation; a whole number is exactly one petal step, so loops close. */
  readonly spin?: number;
  /** 1 = open, 0 = folded away. */
  readonly fade?: number;
}

function paintRing(
  c: Painter,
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

/** How the flower stands at one moment. Shared by the flat painter and the web app's 3D one. */
export interface FlowerMoment {
  /** 0 to 1: how recently a drum was struck. */
  readonly beat: number;
  /** The letter in the heart: the one being sung, or the first at rest. */
  readonly glyph: string;
  /** One for each ring, in the portrait's order. */
  readonly rings: ReadonlyArray<{ readonly grow: number; readonly ringing: boolean }>;
}

export function flowerMoment(portrait: Portrait, t = Infinity, fade = 1): FlowerMoment {
  let beat = 0;
  if (Number.isFinite(t)) {
    for (const b of portrait.beats) {
      if (t >= b && t - b < 0.3) beat = Math.max(beat, 1 - (t - b) / 0.3);
    }
  }
  let singing: PortraitRing | undefined;
  const rings: { grow: number; ringing: boolean }[] = [];
  for (const ring of portrait.rings) {
    const long = Math.max(0.22, ring.duration);
    const ringing =
      (t >= ring.time && t < ring.time + long) ||
      (ring.again?.some((time) => t >= time && t < time + long) ?? false);
    if (ringing) singing = ring; // the latest ring wins, as it is the newest note
    rings.push({ grow: spring((t - ring.time) / 0.5) * fade, ringing });
  }
  return { beat, glyph: (singing ?? portrait.rings[0])?.glyph.toUpperCase() ?? '', rings };
}

/** Paint the flower alone, centred on (x, y). The caller fills the background with `ground`. */
export function paintFlower(
  c: Painter,
  portrait: Portrait,
  palette: FlowerPalette,
  x: number,
  y: number,
  radius: number,
  { t = Infinity, spin = 0, fade = 1 }: FlowerPose = {},
): void {
  const { rings, fold } = portrait;
  const { beat, glyph, rings: poses } = flowerMoment(portrait, t, fade);
  c.save();
  c.translate(x, y);
  c.scale(radius, radius);
  c.lineJoin = 'round';

  // Drum strokes ripple through an outer ring of dots.
  c.fillStyle = palette.spark;
  for (let i = 0; i < fold * 4; i++) {
    const angle = (i / (fold * 4)) * TAU;
    const size = (i % 4 ? 0.006 : 0.012) * (1 + beat * 0.9);
    dot(c, Math.cos(angle) * 0.985, Math.sin(angle) * 0.985, size);
  }

  // Outer rings first, so earlier notes sit on top.
  for (let k = rings.length - 1; k >= 0; k--) {
    const ring = rings[k]!;
    const { grow, ringing } = poses[k]!;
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
  c.font = `600 12px ${FLOWER_FONT}`;
  c.fillText(glyph, 0, 0.9, 19);
  c.restore();
}
