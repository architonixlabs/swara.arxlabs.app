/**
 * The greeting picture: a scene, the flower and the words, laid out for a tall, square or wide
 * canvas. The video, the saved picture and the link preview all come from here, so what a person
 * sends looks the same wherever it opens (ADR-0015).
 */

import { paintFriends, paintNoteShapes } from './friends.js';
import { paintFlower, type FlowerPalette, type FlowerPose, type Painter } from './paint.js';
import type { Portrait } from './portrait.js';
import { paintHalo, paintScene, SCENES, type SceneId, type SceneMoment } from './scene.js';

export interface GreetingCard {
  readonly scene: SceneId;
  readonly portrait: Portrait;
  readonly palette: FlowerPalette;
  /** The large line: the wish, or what this is. */
  readonly title: string;
  readonly name: string;
  /** Who it is from, already worded ("From Ram"). */
  readonly from?: string | undefined;
  /** The small line at the foot. */
  readonly footer: string;
}

const INDIC =
  '"Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans Gurmukhi", "Noto Sans Gujarati", ' +
  '"Noto Sans Oriya", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", ' +
  '"Noto Sans Malayalam"';
const DISPLAY = `Fredoka, "Nirmala UI", ${INDIC}, system-ui, sans-serif`;
const BODY = `Nunito, "Nirmala UI", ${INDIC}, system-ui, sans-serif`;

/** Break `text` into at most `max` lines that fit, shortening the last with an ellipsis. */
function wrapLines(c: Painter, text: string, width: number, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (!line || c.measureText(next).width <= width) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = `${kept[max - 1]}…`;
  return kept;
}

/** Write `text` in up to `max` lines, as large as fits. Returns the y below it. */
function write(
  c: Painter,
  text: string,
  font: string,
  size: number,
  smallest: number,
  width: number,
  max: number,
  x: number,
  y: number,
): number {
  let px = size;
  const fits = (): boolean => {
    c.font = `700 ${px}px ${font}`;
    const lines = wrapLines(c, text, width, 99);
    return lines.length <= max && lines.every((l) => c.measureText(l).width <= width);
  };
  while (!fits() && px > smallest) px -= Math.max(1, size * 0.04);
  c.font = `700 ${px}px ${font}`;
  for (const line of wrapLines(c, text, width, max)) {
    c.fillText(line, x, y, width);
    y += px * 1.18;
  }
  return y;
}

/** Darken an edge so that white words are readable over any scene. */
function shade(c: Painter, w: number, h: number, from: number, to: number, color: string): void {
  const g = c.createLinearGradient(0, from * h, 0, to * h);
  g.addColorStop(0, `${color}f0`);
  g.addColorStop(0.6, `${color}b8`);
  g.addColorStop(1, `${color}00`);
  c.fillStyle = g;
  c.fillRect(0, Math.min(from, to) * h, w, Math.abs(to - from) * h);
}

/**
 * Draws the flower, its note shapes and the friends over the scene already on the canvas. Returns
 * false when it cannot, and then the card draws them flat.
 */
export type GardenPainter = (x: number, y: number, radius: number) => boolean;

export function paintGreetingCard(
  c: Painter,
  w: number,
  h: number,
  card: GreetingCard,
  moment: SceneMoment = {},
  pose: FlowerPose = {},
  garden?: GardenPainter,
): void {
  const { base } = SCENES[card.scene];
  const palette: FlowerPalette = { ...card.palette, ground: base };
  paintScene(c, w, h, card.scene, moment);

  const flower = (x: number, y: number, r: number): void => {
    paintHalo(c, card.scene, x, y, r);
    if (garden?.(x, y, r)) return;
    paintNoteShapes(c, card.portrait, palette, x, y, r, pose.t);
    paintFlower(c, card.portrait, palette, x, y, r, pose);
    paintFriends(c, card.scene, w, x, y, r, moment);
  };
  c.textBaseline = 'top';

  if (w > h * 1.3) {
    // Wide: words on the left, flower on the right.
    const g = c.createLinearGradient(0, 0, w * 0.66, 0);
    g.addColorStop(0, `${base}f5`);
    g.addColorStop(0.7, `${base}c8`);
    g.addColorStop(1, `${base}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, w * 0.66, h);
    flower(w * 0.76, h * 0.475, h * 0.38);
    const x = w * 0.055;
    const width = w * 0.43;
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillStyle = '#ffffff';
    let y = write(c, card.title, DISPLAY, h * 0.115, h * 0.062, width, 3, x, h * 0.11);
    c.fillStyle = '#ffd98a';
    y = write(c, card.name, DISPLAY, h * 0.155, h * 0.055, width, 1, x, y + h * 0.03);
    if (card.from) {
      c.fillStyle = '#ffffff';
      write(c, card.from, BODY, h * 0.062, h * 0.04, width, 1, x, y + h * 0.02);
    }
    c.fillStyle = '#ffffff';
    write(c, card.footer, BODY, h * 0.045, h * 0.03, width, 1, x, h * 0.895);
    return;
  }

  // Tall or square: the wish above, the flower in the middle, the name and sender below.
  const tall = h / w > 1.4;
  const u = tall ? w : w * 0.82;
  shade(c, w, h, 0, tall ? 0.27 : 0.3, base);
  shade(c, w, h, 1, tall ? 0.68 : 0.66, base);
  const r = Math.min(w * 0.35, h * (tall ? 0.24 : 0.23));
  flower(w / 2, h * (tall ? 0.47 : 0.475), r);
  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.fillStyle = '#ffffff';
  write(c, card.title, DISPLAY, u * 0.105, u * 0.05, w * 0.86, tall ? 3 : 2, w / 2, h * 0.055);
  c.fillStyle = '#ffd98a';
  const y = write(c, card.name, DISPLAY, u * 0.13, u * 0.06, w * 0.88, 1, w / 2, h * 0.755);
  if (card.from) {
    c.fillStyle = '#ffffff';
    write(c, card.from, BODY, u * 0.055, u * 0.035, w * 0.86, 1, w / 2, y + u * 0.005);
  }
  c.fillStyle = '#ffffff';
  write(c, card.footer, BODY, u * 0.036, u * 0.024, w * 0.9, 1, w / 2, h * 0.945);
}
