/**
 * Share card — renders a branded, OG-sized (1200×630) PNG of a tune: the SWARA wordmark, the
 * name(s), and the melodic circuit. Fully client-side (no backend); the deep-link (already in the
 * URL) is the playable seed, this is the visual hook. Every share becomes a remixable artifact.
 */

import type { Sequence, NoteStep } from '@swara/core';

const notesOf = (seq: Sequence): NoteStep[] =>
  seq.steps.filter((s): s is NoteStep => s.kind === 'note');

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function drawCircuit(
  ctx: CanvasRenderingContext2D,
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
function drawPlayBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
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

/** Render the share card to PNG bytes. */
export async function renderShareCard(lead: Sequence, partner?: Sequence): Promise<Uint8Array> {
  const W = 1200;
  const H = 630;
  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('share card: canvas unavailable');
  ctx.scale(dpr, dpr);

  // Ensure the brand fonts are ready so the card isn't drawn in a fallback face.
  if (document.fonts?.ready) await document.fonts.ready;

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
  ctx.font = '700 76px Fredoka, system-ui, sans-serif';
  ctx.fillText('SWARA', 64, 52);

  ctx.fillStyle = '#25d6b0';
  ctx.font = '600 22px Nunito, system-ui, sans-serif';
  ctx.fillText('hear your name as music', 66, 142);

  // Title (name, or duet).
  const title = partner?.text ? `${lead.text}  ×  ${partner.text}` : lead.text;
  ctx.fillStyle = '#f4f7fb';
  ctx.font = '700 38px Nunito, system-ui, sans-serif';
  const clipped = title.length > 46 ? `${title.slice(0, 45)}…` : title;
  ctx.fillText(clipped, 64, 196);

  drawCircuit(ctx, lead, partner, { x: 64, y: 270, w: W - 128, h: 268 });
  drawPlayBadge(ctx, 64 + (W - 128) / 2, 270 + 268 / 2, 52);

  ctx.fillStyle = '#6b7a8d';
  ctx.font = '400 20px "JetBrains Mono", monospace';
  ctx.fillText('tap to play  ·  swara.arxlabs.app', 64, H - 46);
  const noteCount = notesOf(lead).length + (partner ? notesOf(partner).length : 0);
  ctx.textAlign = 'right';
  ctx.fillText(`${noteCount} notes`, W - 64, H - 46);
  ctx.textAlign = 'left';

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('share card: PNG encode failed');
  return new Uint8Array(await blob.arrayBuffer());
}
