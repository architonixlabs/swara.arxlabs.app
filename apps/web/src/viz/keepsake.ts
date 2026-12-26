/**
 * Printable keepsake — an A4 portrait sheet (150 dpi) of a tune: the name, a dedication, the
 * melodic circuit, the melody on a treble staff with each letter and its sargam beneath as
 * "lyrics", and a QR code that plays it. Paper-white and ink-light so it prints well; rendered
 * fully client-side.
 */

import qrcode from 'qrcode-generator';
import {
  sargamLabel,
  staffNote,
  TREBLE_BOTTOM_STEP,
  TREBLE_TOP_STEP,
  MEASURE_UNITS,
  type NoteStep,
  type Sequence,
} from '@swara/core';
import { canvasToPng } from './canvasPng.js';

export const KEEPSAKE_WIDTH = 1240;
export const KEEPSAKE_HEIGHT = 1754;

const INK = '#14202e';
const MUTED = '#5b6b7e';
const TEAL = '#0f9e83';
const VIOLET = '#6c5ce7';
const CORAL = '#d9466e';
const PAPER = '#fffdf8';
const FONT = 'Nunito, system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

export interface KeepsakeInput {
  readonly lead: Sequence;
  /** The second name of a duet. */
  readonly partner?: Sequence | undefined;
  /** Headline above the name: a gift title, or "The song of". */
  readonly headline: string;
  readonly name: string;
  readonly message?: string | undefined;
  /** One line describing the sound, e.g. "Raga Bhairav · key of C# · sitar · 76 bpm". */
  readonly details: string;
  /** The playable share URL encoded into the QR code. */
  readonly url: string;
}

const MARGIN = 90;
const LINE_GAP = 16; // distance between staff lines
const HALF = LINE_GAP / 2; // one diatonic step
const MAX_SYSTEMS = 3;

function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (px: number) => string,
  size: number,
  min: number,
  width: number,
): void {
  let px = size;
  ctx.font = font(px);
  while (px > min && ctx.measureText(text).width > width) {
    px -= 2;
    ctx.font = font(px);
  }
}

const clip = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

function drawCircuit(
  ctx: CanvasRenderingContext2D,
  seq: Sequence,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const notes = seq.steps.filter((s): s is NoteStep => s.kind === 'note');
  if (notes.length === 0 || seq.totalUnits === 0) return;
  const lo = Math.min(...notes.map((n) => n.midi)) - 1;
  const hi = Math.max(...notes.map((n) => n.midi)) + 1;
  const span = Math.max(1, hi - lo);
  const pts = notes.map((n) => ({
    x: x + ((n.startUnit + n.units / 2) / seq.totalUnits) * w,
    y: y + ((hi - n.midi) / span) * h,
    long: n.units >= 2,
  }));
  ctx.lineWidth = 3;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, TEAL);
    g.addColorStop(1, VIOLET);
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.long ? 9 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = TEAL;
    ctx.fill();
  }
}

/** One note or rest on the staff. `top` is the y of the top staff line. */
function drawStaffNote(
  ctx: CanvasRenderingContext2D,
  note: NoteStep,
  cx: number,
  top: number,
): void {
  const { step, sharp } = staffNote(note.midi);
  const bottom = top + 4 * LINE_GAP;
  const y = bottom - (step - TREBLE_BOTTOM_STEP) * HALF;

  // Ledger lines below / above the staff.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (let s = TREBLE_BOTTOM_STEP - 2; s >= step; s -= 2) {
    const ly = bottom - (s - TREBLE_BOTTOM_STEP) * HALF;
    ctx.beginPath();
    ctx.moveTo(cx - 15, ly);
    ctx.lineTo(cx + 15, ly);
    ctx.stroke();
  }
  for (let s = TREBLE_TOP_STEP + 2; s <= step; s += 2) {
    const ly = bottom - (s - TREBLE_BOTTOM_STEP) * HALF;
    ctx.beginPath();
    ctx.moveTo(cx - 15, ly);
    ctx.lineTo(cx + 15, ly);
    ctx.stroke();
  }

  if (sharp) {
    ctx.fillStyle = INK;
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('♯', cx - 11, y);
  }

  // Notehead (filled, tilted ellipse).
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx, y, 8.5, 6, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Stem: up on the right below the middle line, down on the left from it upward.
  const up = step < 34;
  const sx = up ? cx + 7.5 : cx - 7.5;
  const ey = up ? y - 3.5 * LINE_GAP : y + 3.5 * LINE_GAP;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, y);
  ctx.lineTo(sx, ey);
  ctx.stroke();

  // Eighth notes (1 unit) get a flag; quarters (2 units, vowels) do not.
  if (note.units === 1) {
    const dir = up ? 1 : -1;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx, ey);
    ctx.bezierCurveTo(sx + 2, ey + dir * 10, sx + 16, ey + dir * 16, sx + 10, ey + dir * 30);
    ctx.stroke();
  }
}

function drawRest(ctx: CanvasRenderingContext2D, units: number, cx: number, top: number): void {
  const mid = top + 2 * LINE_GAP;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 2.4;
  if (units >= 2) {
    // Quarter rest: a zig-zag.
    ctx.beginPath();
    ctx.moveTo(cx - 4, mid - 20);
    ctx.lineTo(cx + 5, mid - 9);
    ctx.lineTo(cx - 4, mid + 2);
    ctx.lineTo(cx + 5, mid + 12);
    ctx.quadraticCurveTo(cx - 8, mid + 8, cx - 2, mid + 22);
    ctx.stroke();
  } else {
    // Eighth rest: a dot with a slanted stroke.
    ctx.beginPath();
    ctx.arc(cx - 4, mid - 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 4, mid - 4);
    ctx.lineTo(cx + 6, mid - 8);
    ctx.lineTo(cx - 2, mid + 14);
    ctx.stroke();
  }
}

/** Natural height of one staff system (staff, ledger room, lyrics and sargam rows). */
const SYSTEM_HEIGHT = 230;

function drawStaff(
  ctx: CanvasRenderingContext2D,
  seq: Sequence,
  left: number,
  topY: number,
  width: number,
  height: number,
): void {
  const measures = Math.max(1, Math.ceil(seq.totalUnits / MEASURE_UNITS));
  // Up to four measures share one line; longer tunes spread over at most three lines.
  const perSystem = measures <= 4 ? measures : Math.max(4, Math.ceil(measures / MAX_SYSTEMS));
  const systems = Math.ceil(measures / perSystem);
  // Short tunes get a larger staff so the sheet is balanced; long ones keep the natural size.
  const scale = Math.min(1.45, Math.max(1, height / (systems * SYSTEM_HEIGHT)));
  ctx.save();
  ctx.translate(left, topY);
  ctx.scale(scale, scale);
  const x = 0;
  const y = 0;
  const w = width / scale;
  const h = height / scale;

  const lead = 46; // room for the time signature
  const unitW = Math.min(44, (w - lead) / (perSystem * MEASURE_UNITS));
  const rowH = Math.min(SYSTEM_HEIGHT, h / systems);
  const lyricPx = Math.max(13, Math.min(22, unitW * 0.9));
  // Dense notes: alternate the sargam labels between two rows so neighbours never collide.
  const stagger = unitW < 30;

  for (let sys = 0; sys < systems; sys++) {
    const top = y + sys * rowH + 48;
    const firstUnit = sys * perSystem * MEASURE_UNITS;
    const lastUnit = Math.min(seq.totalUnits, firstUnit + perSystem * MEASURE_UNITS);
    const systemMeasures = Math.ceil((lastUnit - firstUnit) / MEASURE_UNITS);
    const x0 = x + lead;
    const finalSystem = sys === systems - 1;
    // The last system ends where the tune ends (rounded to a beat), not at an empty measure.
    const endUnits = finalSystem
      ? Math.ceil((lastUnit - firstUnit) / 2) * 2
      : systemMeasures * MEASURE_UNITS;
    const x1 = x0 + endUnits * unitW + (finalSystem ? 8 : 0);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    for (let l = 0; l < 5; l++) {
      ctx.beginPath();
      ctx.moveTo(x, top + l * LINE_GAP);
      ctx.lineTo(x1, top + l * LINE_GAP);
      ctx.stroke();
    }
    // Time signature (4/4: eight eighth-note units per measure) on every system.
    ctx.fillStyle = INK;
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4', x + 18, top + LINE_GAP);
    ctx.fillText('4', x + 18, top + 3 * LINE_GAP);
    // Barlines; a double bar ends the tune.
    for (let m = 1; m <= systemMeasures; m++) {
      const final = finalSystem && m === systemMeasures;
      const bx = final ? x1 : x0 + m * MEASURE_UNITS * unitW;
      ctx.lineWidth = final ? 4 : 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, top);
      ctx.lineTo(bx, top + 4 * LINE_GAP);
      ctx.stroke();
      if (final) {
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx - 7, top);
        ctx.lineTo(bx - 7, top + 4 * LINE_GAP);
        ctx.stroke();
      }
    }

    let lastCluster: number | undefined;
    let noteInSystem = 0;
    seq.steps.forEach((step) => {
      if (step.startUnit < firstUnit || step.startUnit >= lastUnit) return;
      const cx = x0 + (step.startUnit - firstUnit + step.units / 2) * unitW;
      if (step.kind === 'note') drawStaffNote(ctx, step, cx, top);
      else drawRest(ctx, step.units, cx, top);

      // Lyrics: the written glyph (once per syllable) and its sargam.
      const firstOfSyllable = step.cluster === undefined || step.cluster !== lastCluster;
      lastCluster = step.cluster;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      if (firstOfSyllable && step.char.trim() !== '') {
        ctx.fillStyle = INK;
        ctx.font = `700 ${lyricPx}px ${FONT}`;
        ctx.fillText(step.source ?? step.char, cx, top + 4 * LINE_GAP + 46);
      }
      if (step.kind === 'note') {
        const drop = stagger && noteInSystem++ % 2 === 1 ? lyricPx * 0.85 : 0;
        ctx.fillStyle = TEAL;
        ctx.font = `600 ${Math.max(11, lyricPx - 6)}px ${MONO}`;
        ctx.fillText(
          sargamLabel(step.midi, seq.root),
          cx,
          top + 4 * LINE_GAP + 46 + lyricPx + 8 + drop,
        );
      }
    });
  }
  ctx.restore();
}

/**
 * A shorter, equivalent link for the QR code: multi-byte percent-escapes (Indic letters) become
 * raw UTF-8 — a third of the length — while ASCII escapes such as `%20` stay, so the link never
 * breaks at a space.
 */
export function compactUrl(url: string): string {
  return url.replace(/(?:%[89a-f][0-9a-f])+/gi, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run;
    }
  });
}

function drawQr(
  ctx: CanvasRenderingContext2D,
  url: string,
  x: number,
  y: number,
  size: number,
): void {
  // Level L + raw UTF-8 keep long Indic links sparse enough to scan from paper.
  // (qrcode-generator 2.x encodes Latin-1 only; its byte encoder is looked up at call time.)
  qrcode.stringToBytes = (text: string): number[] => Array.from(new TextEncoder().encode(text));
  const qr = qrcode(0, 'L');
  qr.addData(compactUrl(url), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 4;
  const cell = Math.floor(size / (n + quiet * 2));
  const offset = x + Math.floor((size - cell * n) / 2);
  const offsetY = y + Math.floor((size - cell * n) / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(offset + c * cell, offsetY + r * cell, cell, cell);
    }
  }
}

/** Render the keepsake sheet to PNG bytes. */
export async function renderKeepsake(input: KeepsakeInput): Promise<Uint8Array> {
  const W = KEEPSAKE_WIDTH;
  const H = KEEPSAKE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('keepsake: canvas unavailable');
  if (document.fonts?.ready) await document.fonts.ready;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, W - 80, H - 80);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  const wm = ctx.createLinearGradient(MARGIN, 0, MARGIN + 300, 0);
  wm.addColorStop(0, TEAL);
  wm.addColorStop(0.6, VIOLET);
  wm.addColorStop(1, CORAL);
  ctx.fillStyle = wm;
  ctx.font = '700 64px Fredoka, system-ui, sans-serif';
  ctx.fillText('SWARA', MARGIN, 84);
  ctx.fillStyle = MUTED;
  ctx.font = `600 20px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText('a name, turned into music', W - MARGIN, 108);

  ctx.textAlign = 'center';
  ctx.fillStyle = CORAL;
  fit(ctx, input.headline, (px) => `700 ${px}px ${FONT}`, 34, 22, W - 2 * MARGIN);
  ctx.fillText(input.headline, W / 2, 200);
  ctx.fillStyle = INK;
  const name = clip(input.name, 60);
  fit(ctx, name, (px) => `800 ${px}px ${FONT}`, 78, 34, W - 2 * MARGIN);
  ctx.fillText(name, W / 2, 284); // room for Indic matras above the cap height
  if (input.message) {
    ctx.fillStyle = MUTED;
    const msg = `“${clip(input.message, 80)}”`;
    fit(ctx, msg, (px) => `italic 600 ${px}px ${FONT}`, 32, 20, W - 2 * MARGIN);
    ctx.fillText(msg, W / 2, 392);
  }

  const { lead, partner } = input;
  const duet = partner?.steps.some((s) => s.kind === 'note') ? partner : undefined;
  if (duet) {
    // A duet shows both names' note lines, one above the other.
    drawCircuit(ctx, lead, MARGIN + 40, 462, W - 2 * MARGIN - 80, 96);
    drawCircuit(ctx, duet, MARGIN + 40, 566, W - 2 * MARGIN - 80, 96);
  } else {
    drawCircuit(ctx, lead, MARGIN + 40, 462, W - 2 * MARGIN - 80, 200);
  }

  // Two staves fit when each name's tune is one line long; otherwise the first name has the staff.
  const oneLine = (seq: Sequence): boolean => seq.totalUnits <= 4 * MEASURE_UNITS;
  const twoStaves = duet !== undefined && oneLine(lead) && oneLine(duet);
  const caption = (title: string, y: number): void => {
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    fit(ctx, title, (px) => `800 ${px}px ${FONT}`, 28, 18, W - 2 * MARGIN);
    ctx.fillText(title, MARGIN, y);
  };
  caption(duet ? clip(lead.text.trim(), 60) : 'The melody', 720);
  ctx.fillStyle = MUTED;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('Every letter, its note on the staff, and its sargam', MARGIN, 756);
  if (twoStaves) {
    drawStaff(ctx, lead, MARGIN, 770, W - 2 * MARGIN, 280);
    caption(clip(duet.text.trim(), 60), 1090);
    drawStaff(ctx, duet, MARGIN, 1100, W - 2 * MARGIN, 280);
  } else {
    drawStaff(ctx, lead, MARGIN, 780, W - 2 * MARGIN, 600);
  }

  // Footer: the sound + the QR code that plays it.
  const qrSize = 290;
  const footY = H - MARGIN - qrSize - 20;
  drawQr(ctx, input.url, W - MARGIN - qrSize, footY, qrSize);
  ctx.textAlign = 'center';
  ctx.fillStyle = MUTED;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('Scan to play', W - MARGIN - qrSize / 2, footY + qrSize + 6);

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(clip(input.details, 70), MARGIN, footY + 40);
  ctx.fillStyle = MUTED;
  ctx.font = `500 16px ${MONO}`;
  ctx.fillText(clip(compactUrl(input.url), 64), MARGIN, footY + 80);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('Made with Swara · swara.arxlabs.app · Architonix Labs LLP', MARGIN, footY + 150);

  return canvasToPng(canvas);
}
