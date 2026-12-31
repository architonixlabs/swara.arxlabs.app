/**
 * Paints the sound portrait (the model lives in `@swara/core`): the flower itself, plus its
 * exports as a PNG and a looping GIF. The same painter serves the screen, both files and the
 * flower video, so what you save is what you saw (ADR-0012).
 */

import {
  buildGifPalette,
  FLOWER_FONT,
  GifEncoder,
  paintFlower,
  paintGreetingCard,
  type FlowerPalette,
  type FlowerPose,
  type GreetingCard,
  type Portrait,
} from '@swara/core';
import { canvasToPng } from './canvasPng.js';

export { flowerPalette, paintFlower, type FlowerPalette } from '@swara/core';

/** Canvas text does not wait for web fonts by itself. */
export async function loadFlowerFont(): Promise<void> {
  if (!document.fonts) return;
  const fonts = ['600 20px Fredoka', '700 20px Fredoka', '700 20px Nunito'];
  await Promise.all(fonts.map((font) => document.fonts.load(font).catch(() => [])));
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
  c.font = `600 ${px}px ${FLOWER_FONT}`;
  while (c.measureText(text).width > size * 0.9 && px > size * 0.03) {
    px -= size * 0.002;
    c.font = `600 ${px}px ${FLOWER_FONT}`;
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

/** The wish as one square picture: its scene, its flower and its words. */
export async function renderGreetingPng(card: GreetingCard): Promise<Uint8Array> {
  await loadFlowerFont();
  const c = squareContext(PORTRAIT_PNG_SIZE);
  paintGreetingCard(c, PORTRAIT_PNG_SIZE, PORTRAIT_PNG_SIZE, card);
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
