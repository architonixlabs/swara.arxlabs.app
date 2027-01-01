/**
 * Scenes — the world around the flower. Each occasion has its own (fireworks over a city for New
 * Year, lamps for Diwali, kites for Sankranti), and each sound has one when there is no occasion.
 *
 * Everything is drawn from shapes: no picture files, so a scene is sharp at any size, works offline
 * and is the same on the screen, in the video and in the link preview. `clock` is the only thing
 * that moves it; positions come from a fixed hash, so the same moment always looks the same.
 */

import type { Instrument } from './arrangement.js';
import type { OccasionId } from './occasion.js';
import type { Painter } from './paint.js';
import type { ScaleName } from './theory.js';

export type SceneId =
  | 'fireworks'
  | 'party'
  | 'lamps'
  | 'colours'
  | 'kites'
  | 'crescent'
  | 'snow'
  | 'hearts'
  | 'garland'
  | 'temple'
  | 'dawn'
  | 'night'
  | 'garden'
  | 'city'
  | 'river';

const BY_OCCASION: Readonly<Record<OccasionId, SceneId>> = {
  newyear: 'fireworks',
  birthday: 'party',
  congrats: 'party',
  friend: 'party',
  diwali: 'lamps',
  holi: 'colours',
  sankranti: 'kites',
  goodluck: 'kites',
  eid: 'crescent',
  christmas: 'snow',
  love: 'hearts',
  anniversary: 'hearts',
  wedding: 'garland',
  rakhi: 'garland',
  rathyatra: 'temple',
  goodmorning: 'dawn',
  thanks: 'dawn',
  goodnight: 'night',
  newbaby: 'night',
  missyou: 'river',
  sorry: 'river',
  getwell: 'garden',
};

const BY_SCALE: Readonly<Record<ScaleName, SceneId>> = {
  'pentatonic-major': 'garden',
  'pentatonic-minor': 'city',
  major: 'dawn',
  minor: 'city',
  dorian: 'night',
  lydian: 'dawn',
  hirajoshi: 'night',
  blues: 'city',
  bhupali: 'dawn',
  yaman: 'river',
  bhairav: 'temple',
  bhairavi: 'temple',
  kafi: 'colours',
  malkauns: 'night',
  hamsadhwani: 'garland',
};

export function sceneFor(
  occasion: OccasionId | null | undefined,
  scale: ScaleName,
  instrument: Instrument,
): SceneId {
  if (occasion) return BY_OCCASION[occasion];
  if (scale === 'pentatonic-major' && instrument === 'marimba') return 'garland';
  return BY_SCALE[scale];
}

export interface SceneLook {
  /** Top, middle and horizon of the sky. */
  readonly sky: readonly [string, string, string];
  /** The land, and the colour that carries on under the words: always dark enough for white text. */
  readonly base: string;
  /** The light behind the flower. */
  readonly halo: string;
}

export const SCENES: Readonly<Record<SceneId, SceneLook>> = {
  fireworks: { sky: ['#0c0f3d', '#2a1a63', '#8a2f73'], base: '#160b2e', halo: '#3a2a80' },
  party: { sky: ['#3a1466', '#6b1f7d', '#c43b78'], base: '#2c0f45', halo: '#5a1b78' },
  lamps: { sky: ['#1c0b33', '#4d1238', '#a43a22'], base: '#2b0c1c', halo: '#6a1a34' },
  colours: { sky: ['#ffcf70', '#ff9a8b', '#ff6fa8'], base: '#43123f', halo: '#fff0d6' },
  kites: { sky: ['#1d7fc4', '#58b7dd', '#ffe0a3'], base: '#0f2f46', halo: '#d9f3ff' },
  crescent: { sky: ['#06233b', '#0d4a57', '#2f8a78'], base: '#072530', halo: '#11505c' },
  snow: { sky: ['#0b1f47', '#1f4a7a', '#86aecb'], base: '#0d2338', halo: '#27568a' },
  hearts: { sky: ['#3b1247', '#8c2a62', '#f08a7a'], base: '#35103a', halo: '#6e2058' },
  garland: { sky: ['#5a0f3c', '#a3234a', '#f0803c'], base: '#3a0b2b', halo: '#7d1a44' },
  temple: { sky: ['#3f1a52', '#b8453f', '#ffb454'], base: '#33121f', halo: '#8c3340' },
  dawn: { sky: ['#40306e', '#d9667a', '#ffc27a'], base: '#2d1a3f', halo: '#ffd9a0' },
  night: { sky: ['#080c2b', '#16205a', '#40457f'], base: '#0a1030', halo: '#1f2b6e' },
  garden: { sky: ['#0a3a4a', '#12695f', '#8ccf9a'], base: '#0b3038', halo: '#13665f' },
  city: { sky: ['#1d1436', '#533064', '#d47a6a'], base: '#1d1229', halo: '#4a2c60' },
  river: { sky: ['#152c52', '#7a4a72', '#ff9d6b'], base: '#0d2a3c', halo: '#4a3d6b' },
};

export interface SceneMoment {
  /** Seconds that move the scene. The default is a moment at which every scene looks finished. */
  readonly clock?: number;
  /** 0 to 1: how festive the music is right now. */
  readonly energy?: number;
  /** Beats since the music began. Absent when nothing plays, and then nobody dances. */
  readonly beat?: number;
}

/** The still picture: chosen so that fireworks are open and flames are up. */
export const STILL_CLOCK = 1.5;

const TAU = Math.PI * 2;

/** A fixed number from 0 to 1 for item `i` of a group. */
function at(i: number, group: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(group + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const wrap = (x: number): number => x - Math.floor(x);

const BRIGHT = ['#ffd166', '#ff6b9d', '#25d6b0', '#8b9bff', '#ff8a4c', '#ffffff'] as const;
const bright = (i: number): string =>
  BRIGHT[((i % BRIGHT.length) + BRIGHT.length) % BRIGHT.length]!;

interface View {
  readonly c: Painter;
  readonly w: number;
  readonly h: number;
  /** One unit of drawing size. */
  readonly u: number;
  readonly t: number;
  readonly energy: number;
  readonly look: SceneLook;
}

function disc(c: Painter, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fill();
}

/** A soft light. `color` is #rrggbb. */
function glow(c: Painter, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`);
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, alpha));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}

function stars({ c, w, h, u, t }: View, count: number, group = 1): void {
  c.fillStyle = '#ffffff';
  c.save();
  for (let i = 0; i < count; i++) {
    c.globalAlpha = 0.45 + 0.4 * Math.sin(t * (1 + at(i, group) * 2) + i);
    disc(c, at(i, group + 1) * w, at(i, group + 2) * h * 0.7, u * (0.0018 + 0.003 * at(i, group)));
  }
  c.restore();
}

function hills(v: View, color: string, top: number, height: number, group: number): void {
  const { c, w, h } = v;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, h);
  const phase = at(group, 40) * TAU;
  for (let i = 0; i <= 24; i++) {
    const x = i / 24;
    const y = Math.sin(x * 5 + phase) * 0.6 + Math.sin(x * 11 + phase * 2) * 0.4;
    c.lineTo(x * w, h * top - y * h * height);
  }
  c.lineTo(w, h);
  c.closePath();
  c.fill();
}

function skyline(v: View, color: string, light: string, top: number, group: number): void {
  const { c, w, h, u, t } = v;
  const width = u * 0.095;
  const count = Math.ceil(w / width);
  for (let i = 0; i <= count; i++) {
    const tall = h * (1 - top) * (0.45 + 0.55 * at(i, group));
    const x = i * width - width * 0.2;
    c.fillStyle = color;
    c.fillRect(x, h - tall, width * (0.8 + 0.3 * at(i, group + 1)), tall);
    c.fillStyle = light;
    c.save();
    for (let k = 0; k < 10; k++) {
      if (at(i * 10 + k, group + 2) < 0.45) continue;
      const y = h - tall + u * 0.018 + Math.floor(k / 2) * u * 0.026;
      if (y > h - u * 0.01) continue;
      c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 0.8 + i * 3 + k);
      c.fillRect(x + width * (0.18 + 0.36 * (k % 2)), y, width * 0.16, u * 0.012);
    }
    c.restore();
  }
}

function burst(v: View, x: number, y: number, size: number, age: number, color: string): void {
  if (age <= 0 || age >= 1) return;
  const { c, u } = v;
  const reach = size * (1 - Math.pow(1 - age, 3));
  const fade = age < 0.45 ? 1 : 1 - (age - 0.45) / 0.55;
  glow(c, x, y, size * 1.2, color, 0.35 * fade);
  c.save();
  c.globalAlpha = fade;
  c.lineCap = 'round';
  for (let ring = 0; ring < 2; ring++) {
    const rays = ring ? 11 : 20;
    const r = reach * (ring ? 0.55 : 1);
    c.strokeStyle = ring ? '#ffffff' : color;
    c.fillStyle = ring ? '#ffffff' : color;
    c.lineWidth = u * 0.0045;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + ring;
      const fall = age * age * size * 0.28;
      const ex = x + Math.cos(a) * r;
      const ey = y + Math.sin(a) * r + fall;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62 + fall * 0.5);
      c.lineTo(ex, ey);
      c.stroke();
      disc(c, ex, ey, u * 0.006);
    }
  }
  c.restore();
}

/** Marigolds threaded in swags across the top. */
function swags(v: View, count: number, drop: number): void {
  const { c, w, h, u, t } = v;
  const r = u * 0.017;
  for (let s = 0; s < count; s++) {
    const x0 = (s / count) * w;
    const span = w / count;
    const n = Math.max(6, Math.round(span / (r * 1.5)));
    for (let i = 0; i <= n; i++) {
      const p = i / n;
      const x = x0 + p * span;
      const y = r + Math.sin(p * Math.PI) * u * drop + Math.sin(t * 1.4 + s) * u * 0.004;
      c.fillStyle = i % 2 ? '#ff9a1f' : '#ffc93c';
      disc(c, x, y, r);
      c.fillStyle = i % 2 ? '#e5641b' : '#ff9a1f';
      disc(c, x, y, r * 0.45);
    }
  }
  for (let s = 0; s <= count; s++) {
    const x = (s / count) * w + Math.sin(t * 1.2 + s) * u * 0.006;
    for (let i = 0; i < 7; i++) {
      c.fillStyle = i % 2 ? '#ffc93c' : '#ff9a1f';
      disc(c, x, r + i * r * 1.6, r * 0.9);
    }
    c.fillStyle = '#3fae6a';
    c.beginPath();
    c.ellipse(x, r + 7.6 * r * 1.6, r * 0.6, r * 1.6, 0, 0, TAU);
    c.fill();
  }
  void h;
}

/** Small things that fall or rise for ever. */
function drift(
  v: View,
  count: number,
  group: number,
  speed: number,
  draw: (x: number, y: number, i: number, turn: number) => void,
): void {
  const { w, h, t } = v;
  for (let i = 0; i < count; i++) {
    const p = wrap(at(i, group) + t * speed * (0.6 + 0.8 * at(i, group + 1)));
    const x = wrap(at(i, group + 2) + Math.sin(t * 0.7 + i) * 0.015) * w;
    draw(x, (p * 1.1 - 0.05) * h, i, t * 1.6 + i);
  }
}

function lantern(v: View, x: number, y: number, size: number, color: string): void {
  const { c, t } = v;
  const sway = Math.sin(t * 1.1 + x) * size * 0.12;
  c.strokeStyle = '#ffe3a8';
  c.lineWidth = size * 0.05;
  c.beginPath();
  c.moveTo(x, 0);
  c.lineTo(x + sway, y - size * 0.75);
  c.stroke();
  glow(c, x + sway, y, size * 2.1, '#ffc46b', 0.42 + 0.1 * Math.sin(t * 3 + x));
  c.save();
  c.translate(x + sway, y);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-size * 0.28, -size * 0.6);
  c.lineTo(size * 0.28, -size * 0.6);
  c.lineTo(size * 0.52, 0);
  c.lineTo(size * 0.28, size * 0.6);
  c.lineTo(-size * 0.28, size * 0.6);
  c.lineTo(-size * 0.52, 0);
  c.closePath();
  c.fill();
  c.fillStyle = '#ffe9ad';
  c.beginPath();
  c.ellipse(0, 0, size * 0.2, size * 0.38, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#ffd166';
  c.fillRect(-size * 0.3, -size * 0.72, size * 0.6, size * 0.14);
  c.fillRect(-size * 0.3, size * 0.58, size * 0.6, size * 0.12);
  c.restore();
}

function diya(v: View, x: number, y: number, size: number, i: number): void {
  const { c, t, energy } = v;
  const flick = 1 + 0.12 * Math.sin(t * 9 + i * 2.3) + 0.25 * energy;
  glow(c, x, y - size * 0.7, size * 2.4, '#ffab3d', 0.55);
  c.fillStyle = '#c9562b';
  c.beginPath();
  c.moveTo(x - size, y - size * 0.15);
  c.quadraticCurveTo(x, y + size * 1.15, x + size, y - size * 0.15);
  c.closePath();
  c.fill();
  c.fillStyle = '#ffcf70';
  c.beginPath();
  c.ellipse(x, y - size * 0.15, size, size * 0.16, 0, 0, TAU);
  c.fill();
  const tall = size * 1.25 * flick;
  for (const [k, color] of [
    [1, '#ff8a1f'],
    [0.6, '#fff0b8'],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - size * 0.1 - tall * k);
    c.quadraticCurveTo(x + size * 0.5 * k, y - size * 0.4, x, y - size * 0.12);
    c.quadraticCurveTo(x - size * 0.5 * k, y - size * 0.4, x, y - size * 0.1 - tall * k);
    c.fill();
  }
}

function heart(c: Painter, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  c.fill();
}

function balloon(v: View, x: number, y: number, r: number, color: string, i: number): void {
  const { c, t } = v;
  const sway = Math.sin(t * 0.9 + i) * r * 0.25;
  c.strokeStyle = '#ffffff';
  c.save();
  c.globalAlpha = 0.5;
  c.lineWidth = r * 0.05;
  c.beginPath();
  c.moveTo(x + sway, y + r * 1.2);
  c.quadraticCurveTo(x - sway, y + r * 2.4, x, y + r * 3.6);
  c.stroke();
  c.restore();
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x + sway, y, r, r * 1.2, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(x + sway, y + r * 1.12);
  c.lineTo(x + sway - r * 0.16, y + r * 1.38);
  c.lineTo(x + sway + r * 0.16, y + r * 1.38);
  c.closePath();
  c.fill();
  c.save();
  c.globalAlpha = 0.45;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.ellipse(x + sway - r * 0.38, y - r * 0.45, r * 0.16, r * 0.3, 0.5, 0, TAU);
  c.fill();
  c.restore();
}

function kite(v: View, x: number, y: number, s: number, i: number): void {
  const { c, t, h } = v;
  const dx = Math.sin(t * 1.1 + i * 2) * s * 0.35;
  const dy = Math.cos(t * 0.8 + i) * s * 0.25;
  c.save();
  c.strokeStyle = '#ffffff';
  c.globalAlpha = 0.55;
  c.lineWidth = s * 0.025;
  c.beginPath();
  c.moveTo(x + dx, y + dy);
  c.quadraticCurveTo(x + dx - s * 0.5, y + s * 3, x - s * 1.2, h * 0.86);
  c.stroke();
  c.restore();
  c.save();
  c.translate(x + dx, y + dy);
  c.rotate(0.35 + Math.sin(t * 1.3 + i) * 0.18);
  const colors = [bright(i), bright(i + 2)];
  for (let half = 0; half < 2; half++) {
    c.fillStyle = colors[half]!;
    c.beginPath();
    c.moveTo(0, -s);
    c.lineTo(half ? s * 0.8 : -s * 0.8, 0);
    c.lineTo(0, s);
    c.closePath();
    c.fill();
  }
  c.fillStyle = colors[0]!;
  c.beginPath();
  c.moveTo(0, s * 0.85);
  c.lineTo(s * 0.32, s * 1.35);
  c.lineTo(-s * 0.32, s * 1.35);
  c.closePath();
  c.fill();
  c.restore();
}

function dome(c: Painter, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x - r, y);
  c.bezierCurveTo(x - r * 1.35, y - r * 0.9, x - r * 0.35, y - r * 1.15, x, y - r * 1.75);
  c.bezierCurveTo(x + r * 0.35, y - r * 1.15, x + r * 1.35, y - r * 0.9, x + r, y);
  c.closePath();
  c.fill();
}

function pine(c: Painter, x: number, y: number, s: number, snow: string): void {
  for (let k = 0; k < 3; k++) {
    const top = y - s * (2 - k * 0.55);
    const half = s * (0.42 + k * 0.17);
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x + half, top + s * 0.85);
    c.lineTo(x - half, top + s * 0.85);
    c.closePath();
    c.fill();
  }
  const keep = c.fillStyle;
  c.fillStyle = snow;
  c.beginPath();
  c.moveTo(x, y - s * 2);
  c.lineTo(x + s * 0.16, y - s * 1.68);
  c.lineTo(x - s * 0.16, y - s * 1.68);
  c.closePath();
  c.fill();
  c.fillStyle = keep;
}

/** A curved temple tower with its flag. */
function tower(v: View, x: number, y: number, s: number): void {
  const { c, t } = v;
  c.beginPath();
  c.moveTo(x - s * 0.5, y);
  c.bezierCurveTo(x - s * 0.52, y - s * 1.1, x - s * 0.3, y - s * 1.7, x - s * 0.12, y - s * 1.95);
  c.lineTo(x + s * 0.12, y - s * 1.95);
  c.bezierCurveTo(x + s * 0.3, y - s * 1.7, x + s * 0.52, y - s * 1.1, x + s * 0.5, y);
  c.closePath();
  c.fill();
  c.beginPath();
  c.ellipse(x, y - s * 1.98, s * 0.2, s * 0.07, 0, 0, TAU);
  c.fill();
  c.fillRect(x - s * 0.015, y - s * 2.5, s * 0.03, s * 0.55);
  const keep = c.fillStyle;
  const wave = Math.sin(t * 4 + x) * s * 0.07;
  c.fillStyle = '#ffcf3f';
  c.beginPath();
  c.moveTo(x, y - s * 2.5);
  c.quadraticCurveTo(x + s * 0.25, y - s * 2.52 + wave, x + s * 0.52, y - s * 2.34 + wave);
  c.lineTo(x, y - s * 2.2);
  c.closePath();
  c.fill();
  c.fillStyle = keep;
}

function bloom(v: View, x: number, y: number, r: number, color: string, i: number): void {
  const { c, t } = v;
  const sway = Math.sin(t * 1.2 + i) * r * 0.4;
  c.strokeStyle = '#2f9d6a';
  c.lineWidth = r * 0.22;
  c.beginPath();
  c.moveTo(x, y + r * 5);
  c.quadraticCurveTo(x, y + r * 2, x + sway, y);
  c.stroke();
  c.fillStyle = color;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + i;
    disc(c, x + sway + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5);
  }
  c.fillStyle = '#ffd166';
  disc(c, x + sway, y, r * 0.42);
}

const PAINT: Readonly<Record<SceneId, (v: View) => void>> = {
  fireworks: (v) => {
    const { w, h, u, t, energy, look } = v;
    stars(v, 40);
    const shells = 5 + Math.round(energy * 5);
    for (let i = 0; i < shells; i++) {
      const turn = t / 2.1 + at(i, 2);
      const shot = Math.floor(turn);
      const key = i + shot * 13;
      // They open beside and above the flower, not behind it.
      const side = i % 2 ? 0.7 + 0.28 * at(key, 3) : 0.02 + 0.28 * at(key, 3);
      const y = h * (0.07 + 0.42 * at(key, 4));
      burst(v, side * w, y, u * (0.13 + 0.1 * at(key, 5)), wrap(turn), bright(key));
    }
    skyline(v, '#24124a', '#ffd98a', 0.72, 20);
    skyline(v, look.base, '#ff9fb8', 0.83, 25);
  },
  party: (v) => {
    const { c, w, h, u, energy } = v;
    glow(c, w * 0.5, h * 0.95, u * 0.9, '#ff9a6b', 0.5);
    const flags = Math.ceil(w / (u * 0.085));
    for (let i = 0; i < flags; i++) {
      const p = (i + 0.5) / flags;
      const y = u * 0.02 + Math.sin(p * Math.PI * 2) ** 2 * u * 0.05;
      c.fillStyle = bright(i);
      c.beginPath();
      c.moveTo(p * w - u * 0.034, y);
      c.lineTo(p * w + u * 0.034, y);
      c.lineTo(p * w, y + u * 0.075);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 8; i++) {
      const x = i % 2 ? 0.8 + 0.17 * at(i, 8) : 0.03 + 0.17 * at(i, 8);
      const y = 0.24 + 0.58 * ((i >> 1) / 4) + 0.06 * at(i, 9);
      balloon(v, x * w, y * h, u * (0.05 + 0.022 * at(i, 10)), bright(i), i);
    }
    drift(v, 26 + Math.round(34 * energy), 11, 0.12, (x, y, i, turn) => {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      c.fillStyle = bright(i);
      c.fillRect(-u * 0.008, -u * 0.004, u * 0.016, u * 0.008 * Math.abs(Math.cos(turn)) + 1);
      c.restore();
    });
    hills(v, v.look.base, 0.94, 0.012, 3);
  },
  lamps: (v) => {
    const { c, w, h, u, t, energy, look } = v;
    stars(v, 26);
    swags(v, Math.max(3, Math.round(w / (u * 0.34))), 0.055);
    lantern(v, w * 0.1, h * 0.3, u * 0.1, '#e8472b');
    lantern(v, w * 0.9, h * 0.3, u * 0.1, '#d81e5b');
    drift(v, 10 + Math.round(26 * energy), 13, -0.1, (x, y, i) => {
      c.save();
      c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 6 + i);
      c.fillStyle = '#ffd98a';
      disc(c, x, y, u * 0.005);
      c.restore();
    });
    c.fillStyle = look.base;
    c.fillRect(0, h * 0.9, w, h * 0.1 + 1);
    const lamps = Math.max(5, Math.round(w / (u * 0.17)));
    for (let i = 0; i < lamps; i++) diya(v, ((i + 0.5) / lamps) * w, h * 0.91, u * 0.044, i);
  },
  colours: (v) => {
    const { c, w, h, u, t, energy } = v;
    const powder = ['#ff2e7e', '#ffb400', '#1fc7a4', '#7b5cff', '#ff5a36', '#19a7e0'];
    for (let i = 0; i < 12; i++) {
      const puff = 0.75 + 0.25 * Math.sin(t * 1.1 + i * 1.7) + 0.35 * energy;
      const x = i % 2 ? 0.74 + 0.28 * at(i, 14) : -0.02 + 0.28 * at(i, 14);
      const y = 0.06 + 0.84 * (i / 12);
      glow(c, x * w, y * h, u * (0.17 + 0.09 * at(i, 15)) * puff, powder[i % 6]!, 0.85);
    }
    drift(v, 46, 16, -0.06, (x, y, i) => {
      c.fillStyle = powder[i % 6]!;
      disc(c, x, y, u * (0.003 + 0.007 * at(i, 17)));
    });
    hills(v, v.look.base, 0.93, 0.014, 5);
  },
  kites: (v) => {
    const { c, w, h, u, t } = v;
    glow(c, w * 0.82, h * 0.16, u * 0.34, '#fff3c0', 0.95);
    c.fillStyle = '#ffd75e';
    disc(c, w * 0.82, h * 0.16, u * 0.062);
    c.save();
    c.globalAlpha = 0.75;
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const x = wrap(at(i, 18) + t * 0.006) * 1.2 - 0.1;
      const y = h * (0.1 + 0.55 * at(i, 19));
      for (let k = 0; k < 4; k++) {
        disc(c, x * w + (k - 1.5) * u * 0.035, y + (k % 2) * u * 0.012, u * (0.025 + 0.006 * k));
      }
    }
    c.restore();
    (
      [
        [0.11, 0.17, 0.066],
        [0.9, 0.42, 0.058],
        [0.08, 0.56, 0.05],
        [0.58, 0.06, 0.036],
        [0.93, 0.68, 0.04],
        [0.3, 0.05, 0.03],
      ] as const
    ).forEach(([x, y, s], i) => kite(v, x * w, y * h, s * u, i));
    skyline(v, '#1c4a63', '#ffe6a8', 0.86, 31);
    skyline(v, v.look.base, '#ffcf70', 0.92, 35);
  },
  crescent: (v) => {
    const { c, w, h, u, look } = v;
    stars(v, 46);
    glow(c, w * 0.85, h * 0.15, u * 0.26, '#ffe9b0', 0.5);
    c.fillStyle = '#ffe9b0';
    c.beginPath();
    c.arc(w * 0.85, h * 0.15, u * 0.08, 0.5, TAU - 0.5 - 1.0);
    c.arc(w * 0.85 + u * 0.034, h * 0.15 - u * 0.018, u * 0.064, TAU - 1.65, 0.68, true);
    c.closePath();
    c.fill();
    lantern(v, w * 0.09, h * 0.24, u * 0.09, '#1fa08f');
    lantern(v, w * 0.22, h * 0.1, u * 0.055, '#d98b2b');
    lantern(v, w * 0.93, h * 0.46, u * 0.07, '#b8508a');
    glow(c, w * 0.5, h, u * 0.8, '#ffc46b', 0.35);
    c.fillStyle = '#0c3f4a';
    for (const [x, r] of [
      [0.2, 0.09],
      [0.8, 0.09],
    ] as const) {
      dome(c, x * w, h * 0.9, r * u);
      c.fillRect(x * w - r * u, h * 0.9, r * u * 2, h * 0.1);
    }
    c.fillStyle = look.base;
    dome(c, w * 0.5, h * 0.94, u * 0.13);
    c.fillRect(0, h * 0.935, w, h * 0.065 + 1);
    for (const x of [0.06, 0.34, 0.66, 0.94]) {
      c.fillRect(x * w - u * 0.012, h * 0.76, u * 0.024, h * 0.24);
      dome(c, x * w, h * 0.765, u * 0.02);
    }
  },
  snow: (v) => {
    const { c, w, h, u, t, energy, look } = v;
    stars(v, 22);
    hills(v, '#dbeaf5', 0.86, 0.02, 7);
    for (let i = 0; i < 8; i++) {
      const x = i % 2 ? 0.72 + 0.28 * at(i, 21) : 0.28 * at(i, 21);
      c.fillStyle = i % 3 ? '#14513f' : '#0e3d36';
      pine(c, x * w, h * (0.86 + 0.06 * at(i, 22)), u * (0.09 + 0.06 * at(i, 23)), '#ffffff');
    }
    hills(v, look.base, 0.95, 0.01, 8);
    const bulbs = Math.round(w / (u * 0.07));
    c.strokeStyle = '#0a1a33';
    c.lineWidth = u * 0.004;
    c.beginPath();
    for (let i = 0; i <= bulbs; i++) {
      const y = u * 0.03 + Math.sin((i / bulbs) * Math.PI * 3) ** 2 * u * 0.05;
      if (i === 0) c.moveTo(0, y);
      else c.lineTo((i / bulbs) * w, y);
    }
    c.stroke();
    for (let i = 0; i <= bulbs; i++) {
      const x = (i / bulbs) * w;
      const y = u * 0.045 + Math.sin((i / bulbs) * Math.PI * 3) ** 2 * u * 0.05;
      const lit = 0.55 + 0.45 * Math.sin(t * 3 + i * 1.9);
      glow(c, x, y, u * 0.05, bright(i), 0.6 * lit);
      c.fillStyle = bright(i);
      disc(c, x, y, u * 0.011);
    }
    c.fillStyle = '#ffffff';
    drift(v, 46 + Math.round(30 * energy), 24, 0.07, (x, y, i) => {
      disc(c, x, y, u * (0.003 + 0.005 * at(i, 25)));
    });
  },
  hearts: (v) => {
    const { c, w, h, u, t, energy, look } = v;
    glow(c, w * 0.5, h * 0.86, u * 0.75, '#ffc08a', 0.6);
    hills(v, '#5b1c52', 0.86, 0.03, 9);
    hills(v, look.base, 0.93, 0.018, 10);
    drift(v, 16 + Math.round(16 * energy), 26, -0.07, (x, y, i) => {
      const s = u * (0.014 + 0.026 * at(i, 27)) * (1 + 0.1 * Math.sin(t * 4 + i));
      c.save();
      c.globalAlpha = 0.85;
      c.fillStyle = ['#ff5c8a', '#ffd1dc', '#ff8fab', '#ffb36b'][i % 4]!;
      heart(c, x, y, s);
      c.restore();
    });
  },
  garland: (v) => {
    const { c, w, h, u, energy, look } = v;
    glow(c, w * 0.5, h * 0.9, u * 0.85, '#ffc163', 0.55);
    c.fillStyle = '#7a1838';
    for (const x of [0.045, 0.955]) {
      c.fillRect(x * w - u * 0.028, 0, u * 0.056, h);
      for (let i = 0; i < 18; i++) {
        c.fillStyle = i % 2 ? '#ffb52e' : '#ff8a1f';
        disc(c, x * w + Math.sin(i * 1.1) * u * 0.022, (i / 17) * h * 0.95, u * 0.018);
      }
      c.fillStyle = '#7a1838';
    }
    swags(v, Math.max(3, Math.round(w / (u * 0.3))), 0.085);
    drift(v, 16 + Math.round(24 * energy), 28, 0.08, (x, y, i, turn) => {
      c.fillStyle = i % 3 ? '#ffb52e' : '#ff5c8a';
      c.beginPath();
      c.ellipse(x, y, u * 0.012, u * 0.006, turn, 0, TAU);
      c.fill();
    });
    c.fillStyle = look.base;
    c.fillRect(0, h * 0.94, w, h * 0.06 + 1);
  },
  temple: (v) => {
    const { c, w, h, u, look } = v;
    glow(c, w * 0.5, h * 0.62, u * 0.62, '#ffe0a0', 0.75);
    c.fillStyle = '#8f3a3a';
    tower(v, w * 0.13, h * 0.95, u * 0.21);
    tower(v, w * 0.87, h * 0.95, u * 0.21);
    c.fillStyle = '#5e2230';
    tower(v, w * 0.29, h * 0.97, u * 0.12);
    tower(v, w * 0.71, h * 0.97, u * 0.12);
    birds(v, 5);
    c.fillStyle = look.base;
    c.fillRect(0, h * 0.92, w, h * 0.08 + 1);
    const lamps = Math.max(5, Math.round(w / (u * 0.2)));
    for (let i = 0; i < lamps; i++) diya(v, ((i + 0.5) / lamps) * w, h * 0.935, u * 0.026, i);
  },
  dawn: (v) => {
    const { c, w, h, u, t, look } = v;
    const y = h * 0.6;
    c.save();
    c.translate(w * 0.5, y);
    c.rotate(t * 0.03);
    c.globalAlpha = 0.16;
    c.fillStyle = '#fff1c9';
    for (let i = 0; i < 14; i++) {
      c.rotate(TAU / 14);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.max(w, h), -u * 0.09);
      c.lineTo(Math.max(w, h), u * 0.09);
      c.closePath();
      c.fill();
    }
    c.restore();
    glow(c, w * 0.5, y, u * 0.7, '#ffe6ad', 0.8);
    birds(v, 6);
    hills(v, '#a4466b', 0.8, 0.045, 11);
    hills(v, '#63305f', 0.87, 0.035, 12);
    hills(v, look.base, 0.94, 0.02, 13);
  },
  night: (v) => {
    const { c, w, h, u, t, look } = v;
    stars(v, 70);
    glow(c, w * 0.16, h * 0.15, u * 0.26, '#fff3cf', 0.45);
    c.fillStyle = '#fff3cf';
    disc(c, w * 0.16, h * 0.15, u * 0.06);
    c.fillStyle = '#e6d6a8';
    disc(c, w * 0.16 - u * 0.018, h * 0.15 - u * 0.012, u * 0.011);
    disc(c, w * 0.16 + u * 0.02, h * 0.15 + u * 0.02, u * 0.008);
    const fall = wrap(t / 5);
    if (fall < 0.2) {
      const p = fall / 0.2;
      const x = w * (0.55 + 0.4 * p);
      const y = h * (0.06 + 0.16 * p);
      c.save();
      c.globalAlpha = 1 - p;
      c.strokeStyle = '#ffffff';
      c.lineWidth = u * 0.005;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - w * 0.09, y - h * 0.036);
      c.stroke();
      c.restore();
    }
    hills(v, '#252e6b', 0.82, 0.045, 14);
    hills(v, look.base, 0.91, 0.03, 15);
    for (let i = 0; i < 12; i++) {
      const x = at(i, 30) * w + Math.sin(t * 0.8 + i) * u * 0.02;
      const y = h * (0.76 + 0.2 * at(i, 31)) + Math.cos(t * 0.9 + i) * u * 0.015;
      glow(c, x, y, u * 0.03, '#d8ff8a', 0.4 + 0.4 * Math.sin(t * 2 + i));
    }
  },
  garden: (v) => {
    const { c, w, h, u, t, look } = v;
    glow(c, w * 0.8, h * 0.12, u * 0.4, '#d6ffd0', 0.4);
    hills(v, '#1c7d68', 0.84, 0.03, 16);
    hills(v, look.base, 0.93, 0.015, 17);
    const count = Math.round(w / (u * 0.085));
    for (let i = 0; i <= count; i++) {
      const y = h * (0.86 + 0.07 * at(i, 32));
      const color = ['#ff9db5', '#ffd166', '#c5b6ff', '#fff0f3', '#ff8a6b'][i % 5]!;
      bloom(v, (i / count) * w, y, u * (0.022 + 0.012 * at(i, 33)), color, i);
    }
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 0.84 : 0.12) * w + Math.sin(t * 0.7 + i * 2) * u * 0.06;
      const y = h * (0.2 + 0.17 * i) + Math.cos(t * 0.9 + i) * u * 0.04;
      const open = 0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i));
      c.fillStyle = ['#ffd166', '#ff9db5', '#c5b6ff', '#ffffff'][i]!;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(x + side * u * 0.014 * open, y, u * 0.015 * open, u * 0.02, side * 0.5, 0, TAU);
        c.fill();
      }
    }
  },
  city: (v) => {
    const { c, w, h, u, t, look } = v;
    stars(v, 24);
    glow(c, w * 0.84, h * 0.16, u * 0.25, '#ffd9b8', 0.5);
    c.fillStyle = '#ffe3c8';
    disc(c, w * 0.84, h * 0.16, u * 0.055);
    skyline(v, '#4a2a58', '#ffcf9a', 0.7, 50);
    skyline(v, look.base, '#ffd98a', 0.83, 55);
    c.save();
    c.globalAlpha = 0.28;
    c.strokeStyle = '#d9ccff';
    c.lineWidth = u * 0.0025;
    for (let i = 0; i < 34; i++) {
      const y = wrap(at(i, 34) + t * 0.55) * h;
      const x = at(i, 35) * w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - u * 0.007, y + u * 0.035);
      c.stroke();
    }
    c.restore();
  },
  river: (v) => {
    const { c, w, h, u, t, energy, look } = v;
    glow(c, w * 0.5, h * 0.78, u * 0.7, '#ffd08a', 0.75);
    birds(v, 4);
    hills(v, '#54406f', 0.77, 0.03, 18);
    const top = h * 0.79;
    const water = c.createLinearGradient(0, top, 0, h);
    water.addColorStop(0, '#a8607a');
    water.addColorStop(0.5, '#2b4a68');
    water.addColorStop(1, look.base);
    c.fillStyle = water;
    c.fillRect(0, top, w, h - top + 1);
    c.save();
    c.strokeStyle = '#ffd9a8';
    c.lineWidth = u * 0.003;
    for (let i = 0; i < 16; i++) {
      const y = top + (h - top) * at(i, 36);
      const x = wrap(at(i, 37) + t * 0.01) * w;
      c.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.5 + i);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + u * 0.07, y);
      c.stroke();
    }
    c.restore();
    for (let i = 0; i < 6; i++) {
      const x = (wrap(at(i, 38) + t * 0.008) * 1.1 - 0.05) * w;
      const y = top + (h - top) * (0.3 + 0.55 * at(i, 39)) + Math.sin(t * 1.4 + i) * u * 0.004;
      diya({ ...v, energy: energy * 0.6 }, x, y, u * 0.022, i);
    }
  },
};

function birds({ c, w, h, u, t }: View, count: number): void {
  c.save();
  c.strokeStyle = '#2b1838';
  c.globalAlpha = 0.7;
  c.lineWidth = u * 0.005;
  c.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = (wrap(0.08 + i * 0.045 + (i % 2) * 0.62 + t * 0.012) * 1.1 - 0.05) * w;
    const y = h * (0.12 + 0.16 * at(i, 60));
    const flap = u * 0.012 * Math.sin(t * 6 + i);
    c.beginPath();
    c.moveTo(x - u * 0.022, y - flap);
    c.quadraticCurveTo(x - u * 0.008, y - u * 0.008, x, y);
    c.quadraticCurveTo(x + u * 0.008, y - u * 0.008, x + u * 0.022, y - flap);
    c.stroke();
  }
  c.restore();
}

/** Paint a scene over the whole of `w` by `h`. */
export function paintScene(
  c: Painter,
  w: number,
  h: number,
  id: SceneId,
  { clock = STILL_CLOCK, energy = 0 }: SceneMoment = {},
): void {
  const look = SCENES[id];
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, look.sky[0]);
  sky.addColorStop(0.5, look.sky[1]);
  sky.addColorStop(1, look.sky[2]);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.save();
  PAINT[id]({ c, w, h, u: Math.min(w, h), t: clock, energy, look });
  c.restore();
}

/** The light the flower stands in, so its petals read against any scene. */
export function paintHalo(c: Painter, id: SceneId, x: number, y: number, radius: number): void {
  glow(c, x, y, radius * 1.45, SCENES[id].halo, 0.9);
}

/** How festive a moment is: each drum stroke lifts the scene, and a greeting's return most of all. */
export function sceneEnergy(
  beats: readonly number[],
  sections: ReadonlyArray<{ readonly kind: string; readonly time: number }> | undefined,
  t: number,
): number {
  let beat = 0;
  for (const b of beats) if (t >= b && t - b < 0.35) beat = Math.max(beat, 1 - (t - b) / 0.35);
  let part = 0.25;
  for (const s of sections ?? []) {
    if (t < s.time) break;
    part = s.kind === 'celebration' || s.kind === 'landing' ? 0.8 : s.kind === 'wish' ? 0.5 : 0.2;
  }
  return Math.min(1, part + beat * 0.2);
}
