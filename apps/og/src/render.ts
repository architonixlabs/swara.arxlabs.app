/**
 * Server-side share-card renderer (Node, @napi-rs/canvas). Mirrors the browser card in
 * apps/web/src/viz/shareCard.ts so social previews match what users see in the app. Reuses
 * `@swara/core` for the deterministic note model — only the Canvas2D backend differs.
 */

import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import type { Sequence, NoteStep } from '@swara/core';

/** Indic families (bundled by the Docker image) so names in their own script never render as tofu. */
export const INDIC_FONT_FAMILIES: readonly string[] = [
  'Noto Sans Devanagari',
  'Noto Sans Bengali',
  'Noto Sans Gurmukhi',
  'Noto Sans Gujarati',
  'Noto Sans Oriya',
  'Noto Sans Tamil',
  'Noto Sans Telugu',
  'Noto Sans Kannada',
  'Noto Sans Malayalam',
];

const NAME_FONT = `700 38px Nunito, ${INDIC_FONT_FAMILIES.map((f) => `"${f}"`).join(', ')}, sans-serif`;

const notesOf = (seq: Sequence): NoteStep[] =>
  seq.steps.filter((s): s is NoteStep => s.kind === 'note');

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function drawCircuit(
  ctx: SKRSContext2D,
  lead: Sequence,
  partner: Sequence | undefined,
  r: Rect,
): void {
  const ln = notesOf(lead);
  const dn = partner ? notesOf(partner) : [];
  const all = [...ln, ...dn];
  const totalUnits = Math.max(lead.totalUnits, partner?.totalUnits ?? 0);
  if (all.length === 0 || totalUnits === 0) return;

  const lo = Math.min(...all.map((n) => n.midi)) - 1;
  const hi = Math.max(...all.map((n) => n.midi)) + 1;
  const span = Math.max(1, hi - lo);
  const pos = (n: NoteStep): { x: number; y: number } => ({
    x: r.x + (n.startUnit / totalUnits) * r.w + (n.units / totalUnits) * r.w * 0.5,
    y: r.y + ((hi - n.midi) / span) * r.h,
  });

  // Duet voice (violet — clearly a second melody).
  if (dn.length > 0) {
    ctx.strokeStyle = '#9d8cff';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    dn.forEach((n, i) => {
      const p = pos(n);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.85;
    for (const n of dn) {
      const p = pos(n);
      ctx.beginPath();
      ctx.arc(p.x, p.y, n.units >= 2 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#9d8cff';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Lead voice (teal→violet traces + nodes).
  const pts = ln.map(pos);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, '#1abc9c');
    g.addColorStop(1, '#6c5ce7');
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  pts.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, ln[i]!.units >= 2 ? 8 : 6, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#2bd4b4' : '#157f6b';
    ctx.shadowColor = '#1abc9c';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

/** A translucent "play" badge so the card reads as playable (font-independent — drawn shapes). */
function drawPlayBadge(ctx: SKRSContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7,9,12,0.62)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#25d6b0';
  ctx.shadowColor = 'rgba(37,214,176,0.9)';
  ctx.shadowBlur = 22;
  ctx.stroke();
  ctx.shadowBlur = 0;
  const t = r * 0.46;
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.5 + 3, cy - t);
  ctx.lineTo(cx - t * 0.5 + 3, cy + t);
  ctx.lineTo(cx + t + 3, cy);
  ctx.closePath();
  ctx.fillStyle = '#f4f7fb';
  ctx.fill();
  ctx.restore();
}

/** Gift dressing for a card: the occasion title replaces the tagline; the message sits under it. */
export interface CardGift {
  readonly title: string;
  readonly message?: string | undefined;
}

const clip = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** Render the share card to PNG bytes (1200×630). Fonts must be registered before calling. */
export function renderCardPng(lead: Sequence, partner?: Sequence, gift?: CardGift): Buffer {
  const W = 1200;
  const H = 630;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Background + ambient glow.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#07090c');
  bg.addColorStop(1, '#0c1a2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.8, -40, 0, W * 0.8, -40, 520);
  glow.addColorStop(0, 'rgba(13,58,102,0.5)');
  glow.addColorStop(1, 'rgba(13,58,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'top';

  // Wordmark (gradient).
  const wm = ctx.createLinearGradient(64, 0, 620, 0);
  wm.addColorStop(0, '#25d6b0');
  wm.addColorStop(0.6, '#8b7bff');
  wm.addColorStop(1, '#ff7a9c');
  ctx.fillStyle = wm;
  ctx.font = '700 76px Fredoka, sans-serif';
  ctx.fillText('SWARA', 64, 52);

  ctx.fillStyle = gift ? '#ff7a9c' : '#25d6b0';
  ctx.font = `600 22px Nunito, ${INDIC_FONT_FAMILIES.map((f) => `"${f}"`).join(', ')}, sans-serif`;
  ctx.fillText(gift ? clip(gift.title, 70) : 'hear your name as music', 66, 142);

  // Title (name, or duet), with the gift message beside the wordmark when there is one.
  const title = partner?.text ? `${lead.text}  ×  ${partner.text}` : lead.text;
  ctx.fillStyle = '#f4f7fb';
  ctx.font = NAME_FONT;
  ctx.fillText(clip(title, 46), 64, 196);
  if (gift?.message) {
    ctx.fillStyle = '#aebed2';
    ctx.font = `italic 600 24px Nunito, ${INDIC_FONT_FAMILIES.map((f) => `"${f}"`).join(', ')}, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`“${clip(gift.message, 40)}”`, W - 64, 84);
    ctx.textAlign = 'left';
  }

  drawCircuit(ctx, lead, partner, { x: 64, y: 270, w: W - 128, h: 268 });
  drawPlayBadge(ctx, 64 + (W - 128) / 2, 270 + 268 / 2, 52);

  ctx.fillStyle = '#6b7a8d';
  ctx.font = '400 20px "JetBrains Mono", monospace';
  ctx.fillText('tap to play  ·  swara.arxlabs.app', 64, H - 46);
  const noteCount = notesOf(lead).length + (partner ? notesOf(partner).length : 0);
  ctx.textAlign = 'right';
  ctx.fillText(`${noteCount} notes`, W - 64, H - 46);
  ctx.textAlign = 'left';

  return canvas.toBuffer('image/png');
}
