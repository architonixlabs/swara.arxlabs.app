/**
 * Friends — two small animals beside the flower, and one shape above it for each note of the name.
 * They are built from circles, triangles and lines like the scenes, so they need no picture files
 * and look the same on the screen, in the video and in the link preview (ADR-0015).
 *
 * They move only with the music: `beat` dances them, `energy` makes them sing and then jump.
 */

import type { FlowerPalette, Painter } from './paint.js';
import type { Portrait } from './portrait.js';
import { STILL_CLOCK, type SceneId, type SceneMoment } from './scene.js';

export type FriendKind =
  | 'bear'
  | 'bunny'
  | 'cat'
  | 'elephant'
  | 'fox'
  | 'owl'
  | 'peacock'
  | 'penguin'
  | 'snowman'
  | 'tiger';
type Hat = 'party' | 'turban' | 'woolly' | 'flowers' | 'none';

export interface Friend {
  readonly kind: FriendKind;
  readonly hat: Hat;
}
const is = (kind: FriendKind, hat: Hat = 'none'): Friend => ({ kind, hat });

/** Who comes to each scene: the one on the left, then the one on the right. */
export const FRIENDS: Readonly<Record<SceneId, readonly [Friend, Friend]>> = {
  fireworks: [is('cat', 'party'), is('bear', 'party')],
  party: [is('bunny', 'party'), is('bear', 'party')],
  lamps: [is('elephant', 'flowers'), is('peacock')],
  colours: [is('tiger', 'flowers'), is('bunny', 'flowers')],
  kites: [is('fox', 'turban'), is('tiger')],
  crescent: [is('cat'), is('owl')],
  snow: [is('penguin', 'woolly'), is('snowman', 'woolly')],
  hearts: [is('bunny', 'flowers'), is('bear')],
  garland: [is('elephant', 'turban'), is('peacock')],
  temple: [is('elephant', 'flowers'), is('tiger')],
  dawn: [is('bunny'), is('fox')],
  night: [is('owl'), is('bear', 'woolly')],
  garden: [is('peacock'), is('fox', 'flowers')],
  city: [is('cat'), is('fox')],
  river: [is('elephant'), is('owl')],
};

interface Coat {
  readonly body: string;
  readonly shade: string;
  readonly belly: string;
}
const COATS: Readonly<Record<FriendKind, Coat>> = {
  bear: { body: '#c98a56', shade: '#9b6238', belly: '#f6dcb8' },
  bunny: { body: '#fff3f5', shade: '#ffb3c6', belly: '#ffffff' },
  cat: { body: '#8d86e8', shade: '#635bc4', belly: '#e4e1ff' },
  elephant: { body: '#8fb4dc', shade: '#6489b8', belly: '#d3e4f6' },
  fox: { body: '#ff8a4c', shade: '#d4602a', belly: '#fff1e2' },
  owl: { body: '#b98a5e', shade: '#855c3a', belly: '#f7e2bd' },
  peacock: { body: '#1f9fc4', shade: '#0f6f93', belly: '#7fe0d8' },
  penguin: { body: '#3b4a78', shade: '#28345a', belly: '#ffffff' },
  snowman: { body: '#ffffff', shade: '#c9dcf0', belly: '#ffffff' },
  tiger: { body: '#ffb03b', shade: '#d97f16', belly: '#fff3da' },
};
const INK = '#231a3a';
const TAU = Math.PI * 2;
const NOTE_COLORS = ['#ffd166', '#25d6b0', '#ff9db5'] as const;

function blob(c: Painter, x: number, y: number, rx: number, ry = rx, turn = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fill();
}
function shape(c: Painter, points: ReadonlyArray<readonly [number, number]>): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function limb(c: Painter, color: string, width: number, x: number, y: number, a: number): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17);
  c.stroke();
}

interface Pose {
  /** Arms: 0 hangs, 1 is straight up. */
  readonly arms: number;
  /** The mouth: 0 smiles, 1 sings. */
  readonly sing: number;
  readonly blink: boolean;
  /** -1 to 1: which way the dance leans. */
  readonly lean: number;
}

/** What stands behind the head: ears, or a peacock's fan. */
function paintBack(c: Painter, kind: FriendKind, coat: Coat, pose: Pose): void {
  const sides = [-1, 1] as const;
  c.fillStyle = coat.body;
  if (kind === 'peacock') {
    for (let i = 0; i < 9; i++) {
      c.save();
      c.translate(0, -0.34);
      c.rotate((i - 4) * 0.33 + pose.lean * 0.07);
      c.fillStyle = i % 2 ? '#17a58c' : '#2fc79b';
      blob(c, 0, -0.42, 0.085, 0.2);
      c.fillStyle = '#ffd166';
      blob(c, 0, -0.5, 0.05, 0.07);
      c.fillStyle = '#2a3fae';
      blob(c, 0, -0.5, 0.027, 0.04);
      c.restore();
    }
    for (const lean of [-0.35, 0, 0.35]) {
      const [x, y] = [Math.sin(lean) * 0.2, -0.84 - Math.cos(lean) * 0.15];
      c.strokeStyle = coat.shade;
      c.lineWidth = 0.018;
      c.beginPath();
      c.moveTo(0, -0.84);
      c.lineTo(x, y);
      c.stroke();
      c.fillStyle = '#ffd166';
      blob(c, x, y, 0.027);
    }
    return;
  }
  for (const s of sides) {
    if (kind === 'bear' || kind === 'tiger') {
      c.fillStyle = coat.body;
      blob(c, s * 0.2, -0.85, 0.09);
      c.fillStyle = coat.shade;
      blob(c, s * 0.2, -0.85, 0.05);
    } else if (kind === 'cat' || kind === 'fox') {
      c.fillStyle = coat.body;
      shape(c, [
        [s * 0.07, -0.86],
        [s * 0.28, -0.72],
        [s * 0.27, -1.02],
      ]);
      c.fillStyle = kind === 'fox' ? INK : '#ffb3c6';
      shape(c, [
        [s * 0.15, -0.87],
        [s * 0.25, -0.8],
        [s * 0.245, -0.95],
      ]);
    } else if (kind === 'bunny') {
      const flop = s * 0.12 + pose.lean * 0.16;
      c.save();
      c.translate(s * 0.1, -0.84);
      c.rotate(flop);
      c.fillStyle = coat.body;
      blob(c, 0, -0.15, 0.07, 0.19);
      c.fillStyle = coat.shade;
      blob(c, 0, -0.14, 0.035, 0.13);
      c.restore();
    } else if (kind === 'elephant') {
      const flap = 0.03 * pose.lean * s;
      c.fillStyle = coat.shade;
      blob(c, s * (0.33 + flap), -0.66, 0.16, 0.19);
      c.fillStyle = '#f7b8c4';
      blob(c, s * (0.33 + flap), -0.66, 0.1, 0.13);
    } else if (kind === 'owl') {
      c.fillStyle = coat.shade;
      shape(c, [
        [s * 0.08, -0.84],
        [s * 0.25, -0.76],
        [s * 0.24, -0.98],
      ]);
    }
  }
  if (kind === 'fox' || kind === 'cat' || kind === 'tiger') {
    c.strokeStyle = coat.body;
    c.lineWidth = kind === 'fox' ? 0.12 : 0.07;
    c.beginPath();
    c.moveTo(0.14, -0.12);
    c.quadraticCurveTo(0.42, -0.1, 0.36 + pose.lean * 0.05, -0.4);
    c.stroke();
    c.fillStyle = kind === 'fox' ? coat.belly : coat.shade;
    blob(c, 0.36 + pose.lean * 0.05, -0.41, kind === 'fox' ? 0.06 : 0.036);
  }
}

function paintBody(c: Painter, kind: FriendKind, coat: Coat, pose: Pose): void {
  const feet = kind === 'owl' || kind === 'penguin' || kind === 'peacock' ? '#ff9a3c' : coat.shade;
  if (kind !== 'snowman') {
    c.fillStyle = feet;
    blob(c, -0.1, -0.025, 0.085, 0.045);
    blob(c, 0.1, -0.025, 0.085, 0.045);
  }
  const wood = kind === 'snowman';
  for (const s of [-1, 1] as const) {
    // From hanging beside the body to straight up.
    const angle = Math.PI / 2 - s * (0.35 + pose.arms * 2.2);
    limb(c, wood ? '#7a5230' : coat.shade, wood ? 0.03 : 0.085, s * 0.17, -0.34, angle);
  }
  c.fillStyle = coat.body;
  blob(c, 0, -0.24, 0.22, 0.22);
  c.fillStyle = coat.belly;
  if (kind !== 'snowman') blob(c, 0, -0.21, 0.135, 0.155);
  if (kind === 'owl') {
    c.fillStyle = coat.body;
    for (let i = 0; i < 5; i++) {
      const x = (i < 3 ? i - 1 : i - 3.5) * 0.08;
      const y = i < 3 ? -0.25 : -0.17;
      shape(c, [
        [x - 0.03, y],
        [x + 0.03, y],
        [x, y + 0.045],
      ]);
    }
  }
  if (kind === 'snowman') {
    c.fillStyle = INK;
    for (const y of [-0.14, -0.24, -0.34]) blob(c, 0, y, 0.02);
  }
  if (kind === 'tiger') {
    c.fillStyle = coat.shade;
    for (const s of [-1, 1] as const)
      for (const y of [-0.3, -0.2])
        shape(c, [
          [s * 0.215, y - 0.035],
          [s * 0.215, y + 0.035],
          [s * 0.13, y],
        ]);
  }
}

function paintFace(c: Painter, kind: FriendKind, coat: Coat, pose: Pose): void {
  const y = -0.66;
  c.fillStyle = coat.body;
  blob(c, 0, y, 0.27, 0.235);
  if (kind === 'penguin') {
    c.fillStyle = coat.belly;
    blob(c, -0.09, y + 0.02, 0.12, 0.15);
    blob(c, 0.09, y + 0.02, 0.12, 0.15);
    blob(c, 0, y + 0.09, 0.15, 0.1);
  } else if (kind === 'owl') {
    c.fillStyle = coat.belly;
    blob(c, -0.11, y - 0.01, 0.115);
    blob(c, 0.11, y - 0.01, 0.115);
  } else if (kind === 'fox') {
    c.fillStyle = coat.belly;
    blob(c, -0.13, y + 0.08, 0.12, 0.09, -0.4);
    blob(c, 0.13, y + 0.08, 0.12, 0.09, 0.4);
  } else if (kind === 'tiger') {
    c.fillStyle = coat.shade;
    for (const x of [-0.07, 0, 0.07])
      shape(c, [
        [x - 0.022, y - 0.215 + Math.abs(x) * 0.2],
        [x + 0.022, y - 0.215 + Math.abs(x) * 0.2],
        [x, y - 0.11],
      ]);
  }
  if (kind === 'bear' || kind === 'tiger' || kind === 'cat') {
    c.fillStyle = coat.belly;
    blob(c, 0, y + 0.08, 0.11, 0.08);
  }

  // Eyes
  for (const s of [-1, 1] as const) {
    if (pose.blink) {
      c.strokeStyle = INK;
      c.lineWidth = 0.018;
      c.beginPath();
      c.moveTo(s * 0.11 - 0.035, y - 0.01);
      c.quadraticCurveTo(s * 0.11, y + 0.02, s * 0.11 + 0.035, y - 0.01);
      c.stroke();
    } else {
      c.fillStyle = INK;
      blob(c, s * 0.11, y - 0.015, 0.036, 0.045);
      c.fillStyle = '#ffffff';
      blob(c, s * 0.11 + 0.012, y - 0.032, 0.013);
    }
    c.save();
    c.globalAlpha = 0.55;
    c.fillStyle = '#ff7f9c';
    blob(c, s * 0.185, y + 0.06, 0.036, 0.024);
    c.restore();
  }

  // Nose, beak or trunk, and the mouth
  const beak = kind === 'owl' || kind === 'penguin' || kind === 'peacock';
  if (beak) {
    const gape = 0.035 * pose.sing;
    c.fillStyle = '#ff9a3c';
    shape(c, [
      [-0.045, y + 0.035],
      [0.045, y + 0.035],
      [0, y + 0.085 - gape * 0.4],
    ]);
    c.fillStyle = '#e06f1f';
    shape(c, [
      [-0.032, y + 0.06 + gape],
      [0.032, y + 0.06 + gape],
      [0, y + 0.1 + gape],
    ]);
  } else if (kind === 'elephant') {
    const lift = pose.sing;
    c.strokeStyle = coat.shade;
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(0, y + 0.05);
    c.quadraticCurveTo(0, y + 0.26 - lift * 0.06, 0.13, y + 0.24 - lift * 0.1);
    c.quadraticCurveTo(0.2, y + 0.23 - lift * 0.12, 0.2, y + 0.17 - lift * 0.2);
    c.stroke();
  } else {
    c.fillStyle = kind === 'snowman' ? '#ff8a3c' : kind === 'bunny' ? '#ff7f9c' : INK;
    if (kind === 'snowman')
      shape(c, [
        [0, y + 0.01],
        [0, y + 0.06],
        [0.16, y + 0.05],
      ]);
    else blob(c, 0, y + 0.04, 0.03, 0.022);
    if (pose.sing > 0.1) {
      c.fillStyle = '#7a2340';
      blob(c, 0, y + 0.115, 0.036, 0.02 + 0.03 * pose.sing);
      c.fillStyle = '#ff8fa8';
      blob(c, 0, y + 0.13 + 0.015 * pose.sing, 0.02, 0.014);
    } else {
      c.strokeStyle = INK;
      c.lineWidth = 0.015;
      c.beginPath();
      c.moveTo(-0.055, y + 0.08);
      c.quadraticCurveTo(-0.028, y + 0.12, 0, y + 0.08);
      c.quadraticCurveTo(0.028, y + 0.12, 0.055, y + 0.08);
      c.stroke();
    }
    if (kind === 'cat' || kind === 'tiger') {
      c.strokeStyle = INK;
      c.lineWidth = 0.009;
      for (const s of [-1, 1] as const)
        for (const d of [-0.02, 0.02]) {
          c.beginPath();
          c.moveTo(s * 0.14, y + 0.08 + d * 0.5);
          c.lineTo(s * 0.31, y + 0.07 + d * 1.8);
          c.stroke();
        }
    }
  }
}

function paintHat(c: Painter, hat: Hat): void {
  const y = -0.86;
  if (hat === 'party') {
    c.fillStyle = '#ff6b9d';
    shape(c, [
      [-0.12, y],
      [0.12, y],
      [0, y - 0.28],
    ]);
    c.fillStyle = '#ffd166';
    shape(c, [
      [-0.082, y - 0.09],
      [0.082, y - 0.09],
      [0.05, y - 0.165],
      [-0.05, y - 0.165],
    ]);
    c.fillStyle = '#25d6b0';
    blob(c, 0, y - 0.29, 0.045);
  } else if (hat === 'turban') {
    c.fillStyle = '#e2356b';
    blob(c, 0, y - 0.03, 0.2, 0.105);
    c.strokeStyle = '#ffd166';
    c.lineWidth = 0.022;
    for (const s of [-1, 1] as const) {
      c.beginPath();
      c.moveTo(s * 0.185, y - 0.0);
      c.quadraticCurveTo(s * 0.06, y - 0.03, 0, y - 0.115);
      c.stroke();
    }
    c.fillStyle = '#ffd166';
    blob(c, 0, y - 0.15, 0.028, 0.075);
    c.fillStyle = '#25d6b0';
    blob(c, 0, y - 0.05, 0.03);
  } else if (hat === 'woolly') {
    c.fillStyle = '#e5484d';
    c.beginPath();
    c.arc(0, y + 0.02, 0.19, Math.PI, TAU);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffffff';
    blob(c, 0, y - 0.18, 0.055);
    blob(c, 0, y + 0.02, 0.215, 0.042);
  } else if (hat === 'flowers') {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.085;
      const fy = y + 0.018 * i * i;
      c.fillStyle = i % 2 ? '#ffd166' : '#ff6b9d';
      for (let p = 0; p < 5; p++) {
        blob(c, x + Math.cos((p / 5) * TAU) * 0.032, fy + Math.sin((p / 5) * TAU) * 0.032, 0.026);
      }
      c.fillStyle = '#ffffff';
      blob(c, x, fy, 0.018);
    }
  }
}

/** One friend, its feet at (x, y) and about `size` tall. `side` 0 is the left one, 1 the right. */
export function paintFriend(
  c: Painter,
  { kind, hat }: Friend,
  x: number,
  y: number,
  size: number,
  { clock = STILL_CLOCK, energy = 0, beat }: SceneMoment = {},
  side: 0 | 1 = 0,
): void {
  // They pop up during a scene's entrance, one just after the other.
  const p = Math.min(1, Math.max(0, (clock - STILL_CLOCK + 1.7 - side * 0.35) / 0.6)) - 1;
  const pop = 1 + 2.7 * p * p * p + 1.7 * p * p;
  if (pop <= 0.01) return;
  const dancing = beat !== undefined;
  const swing = dancing ? Math.sin((beat + side) * Math.PI) : 0;
  const hop = dancing ? Math.abs(Math.sin(beat * Math.PI)) : 0;
  const jump = hop * (energy > 0.6 ? 0.2 : 0.055);
  const squash = dancing ? 0.05 * (0.5 - hop) : 0;
  const pose: Pose = {
    arms: dancing ? (energy > 0.6 ? 0.8 + 0.2 * swing : 0.35 + 0.3 * swing) : side ? 0.75 : 0.5,
    sing: dancing && energy > 0.25 ? hop : 0,
    blink: dancing && (clock + side * 1.3) % 2.9 < 0.13,
    lean: swing,
  };

  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.save();
  c.globalAlpha = 0.32 * Math.min(1, pop);
  c.fillStyle = '#05040f';
  blob(c, 0, 0, 0.25 * (1 - jump), 0.045);
  c.restore();
  c.save();
  c.translate(0, -jump);
  c.rotate(swing * 0.09);
  c.scale(pop * (1 + squash), pop * (1 - squash));
  const coat = COATS[kind];
  paintBack(c, kind, coat, pose);
  paintBody(c, kind, coat, pose);
  paintFace(c, kind, coat, pose);
  paintHat(c, hat);
  c.restore();
  if (dancing && pose.sing > 0) paintSong(c, beat, side);
  c.restore();
}

/** Notes float up from a singer. */
function paintSong(c: Painter, beat: number, side: 0 | 1): void {
  const out = side ? -1 : 1;
  for (let i = 0; i < 2; i++) {
    const life = (beat / 2 + i / 2 + side / 4) % 1;
    const x = out * (-0.36 - 0.06 * Math.sin(life * 6 + i));
    const y = -0.72 - life * 0.5;
    c.save();
    c.globalAlpha = Math.sin(life * Math.PI);
    c.fillStyle = NOTE_COLORS[(Math.floor(beat / 2 + i / 2 + side / 4) + i) % 3]!;
    c.strokeStyle = c.fillStyle;
    c.lineWidth = 0.022;
    blob(c, x, y, 0.045, 0.034, -0.35);
    c.beginPath();
    c.moveTo(x + 0.038, y - 0.01);
    c.lineTo(x + 0.038, y - 0.15);
    c.quadraticCurveTo(x + 0.06, y - 0.1, x + 0.1, y - 0.09);
    c.stroke();
    c.restore();
  }
}

/** The two friends of a scene, standing at the lower corners of a flower. `w` keeps them on canvas. */
export function paintFriends(
  c: Painter,
  scene: SceneId,
  w: number,
  x: number,
  y: number,
  radius: number,
  moment: SceneMoment = {},
): void {
  const size = radius * 0.72;
  const [left, right] = FRIENDS[scene];
  const half = size * 0.46;
  const feet = y + radius * 1.06;
  paintFriend(c, left, Math.max(half, x - radius * 0.93), feet, size, moment, 0);
  paintFriend(c, right, Math.min(w - half, x + radius * 0.93), feet, size, moment, 1);
}

function polygon(c: Painter, r: number, sides: number, dent = 1): void {
  c.beginPath();
  const n = dent < 1 ? sides * 2 : sides;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    const d = dent < 1 && i % 2 ? r * dent : r;
    if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}

/** More shapes than this would crowd the arch, so a long text shows its first ones. */
const MAX_SHAPES = 16;

/**
 * An arch of shapes over the flower, one for each note of the name in the order they are sung. The
 * pitch picks the shape and its colour, and the one that is sounding hops off the arch.
 */
export function paintNoteShapes(
  c: Painter,
  portrait: Portrait,
  palette: FlowerPalette,
  x: number,
  y: number,
  radius: number,
  t = Infinity,
): void {
  const rings = portrait.rings.slice(0, MAX_SHAPES);
  const step = Math.min(0.3, 2.5 / Math.max(1, rings.length - 1));
  const first = -Math.PI / 2 - (step * (rings.length - 1)) / 2;
  rings.forEach((ring, i) => {
    let hop = 0;
    for (const time of [ring.time, ...(ring.again ?? [])]) {
      const age = (t - time) / Math.max(0.28, ring.duration);
      if (age >= 0 && age < 1) hop = Math.sin(age * Math.PI);
    }
    const a = first + i * step;
    const far = radius * (1.1 + 0.07 * hop);
    c.save();
    c.translate(x + Math.cos(a) * far, y + Math.sin(a) * far);
    c.rotate(a + Math.PI / 2 + hop * 0.8);
    const r = radius * (ring.long ? 0.075 : 0.06) * (1 + 0.55 * hop);
    c.fillStyle = hop > 0 ? '#ffffff' : palette.petals[ring.color]!;
    c.strokeStyle = palette.ground;
    c.lineWidth = radius * 0.014;
    c.lineJoin = 'round';
    if (ring.color === 0) polygon(c, r * 0.95, 4);
    else if (ring.color === 1) polygon(c, r * 1.1, 3);
    else if (ring.color === 2) polygon(c, r * 1.2, 5, 0.5);
    else if (ring.color === 3) polygon(c, r, 6);
    else {
      c.beginPath();
      c.arc(0, 0, r * 0.85, 0, TAU);
    }
    c.fill();
    c.stroke();
    c.restore();
  });
}
