/**
 * Server-side link previews (Node, @napi-rs/canvas): the same scene, flower and words as the app
 * and the video, from the painter in `@swara/core` (ADR-0015). Only the canvas backend differs.
 */

import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import {
  buildArrangement,
  buildGreeting,
  buildPortrait,
  buildSequence,
  flowerPalette,
  MAX_SWING,
  occasionTitle,
  paintGreetingCard,
  sceneFor,
  type GreetingCard,
  type Painter,
  type ShareState,
} from '@swara/core';

const W = 1200;
const H = 630;

export const displayName = (tune: ShareState): string =>
  tune.partnerText.trim() ? `${tune.text} × ${tune.partnerText}` : tune.text;

/** What the preview of a tune shows: exactly what the person who opens it will see. */
export function cardFor(tune: ShareState): GreetingCard {
  const lead = buildSequence(tune.text, tune.scale, tune.root);
  const partner = tune.partnerText.trim()
    ? buildSequence(tune.partnerText, tune.scale, tune.root)
    : undefined;
  const settings = { ...tune, swing: (tune.swingPercent / 36) * MAX_SWING };
  const score =
    tune.occasion && tune.greeting
      ? buildGreeting(lead, settings, tune.occasion, partner)
      : buildArrangement(lead, settings, partner);
  const name = displayName(tune);
  return {
    scene: sceneFor(tune.occasion, tune.scale, tune.instrument),
    portrait: buildPortrait(score, lead, partner),
    palette: flowerPalette(tune.scale, tune.instrument),
    title:
      tune.message ??
      (tune.occasion ? occasionTitle(tune.occasion, name) : 'Hear your name as music'),
    name,
    // A dash reads the same in every language a wish may be written in.
    from: tune.from ? `– ${tune.from}` : undefined,
    footer: 'Tap to play · swara.arxlabs.app',
  };
}

/** A "play" badge at the flower's edge, so the picture reads as something to press. */
function drawPlayBadge(ctx: SKRSContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#25d6b0';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  const t = r * 0.44;
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.6, cy - t);
  ctx.lineTo(cx - t * 0.6, cy + t);
  ctx.lineTo(cx + t, cy);
  ctx.closePath();
  ctx.fillStyle = '#07150f';
  ctx.fill();
}

/** Render the preview to PNG bytes (1200×630). Fonts must be registered before calling. */
export function renderCardPng(card: GreetingCard): Buffer {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  paintGreetingCard(ctx as unknown as Painter, W, H, card);
  drawPlayBadge(ctx, W * 0.76, H * 0.475, 58);
  return canvas.toBuffer('image/png');
}
