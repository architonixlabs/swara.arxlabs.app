/**
 * The "Melodic Circuit" — Swara's signature visualization. Each note is a node on a board;
 * consecutive notes are wired by a teal→violet signal trace; while playing, a pulse flows along
 * the trace to each note as it sounds and the live node glows. A duet partner's melody overlays
 * as a second (violet) voice. Ties the brand (node networks / circuit traces) to the subject (a
 * melody). Respects `prefers-reduced-motion`.
 */

import { useEffect, useRef } from 'react';
import type { Sequence, NoteStep } from '@swara/core';
import { noteLabel } from '@swara/core';

interface PianoRollProps {
  sequence: Sequence;
  currentStep: number | null;
  partner?: Sequence | undefined;
  partnerStep?: number | null;
}

interface Node {
  stepIndex?: number | undefined;
  x: number;
  y: number;
  r: number;
  midi: number;
}

const C = {
  bg0: '#0a121d',
  bg1: '#0e1722',
  gridC: '#22405b',
  trace: '#1abc9c',
  trace2: '#6c5ce7',
  node: '#2bd4b4',
  nodeDim: '#1a8f78',
  duet: '#9d8cff',
  active: '#ff7a9c',
  text: '#7589a3',
};

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const notesOf = (seq: Sequence): NoteStep[] =>
  seq.steps.filter((s): s is NoteStep => s.kind === 'note');

export function PianoRoll({
  sequence,
  currentStep,
  partner,
  partnerStep,
}: PianoRollProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(currentStep);
  const partnerStepRef = useRef(partnerStep ?? null);
  const rafRef = useRef<number | null>(null);
  const prevActive = useRef<number | null>(null);
  const transStart = useRef(0);

  useEffect(() => {
    if (stepRef.current !== currentStep) {
      prevActive.current = stepRef.current;
      transStart.current = performance.now();
      stepRef.current = currentStep;
    }
  }, [currentStep]);

  useEffect(() => {
    partnerStepRef.current = partnerStep ?? null;
  }, [partnerStep]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = prefersReducedMotion();

    const layout = (): {
      v1: Node[];
      v2: Node[];
      w: number;
      h: number;
      lo: number;
      hi: number;
    } => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 900;
      const h = canvas.clientHeight || 260;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const lead = notesOf(sequence);
      const duet = partner ? notesOf(partner) : [];
      const all = [...lead, ...duet];
      const totalUnits = Math.max(sequence.totalUnits, partner?.totalUnits ?? 0);
      if (all.length === 0 || totalUnits === 0) return { v1: [], v2: [], w, h, lo: 60, hi: 72 };

      const midis = all.map((n) => n.midi);
      const lo = Math.min(...midis) - 1;
      const hi = Math.max(...midis) + 1;
      const span = Math.max(1, hi - lo);
      const padX = 26;
      const padTop = 22;
      const plotW = w - padX * 2;
      const plotH = h - padTop - 20;

      const place = (n: NoteStep, vowelR: number, dimR: number, stepIndex?: number): Node => ({
        stepIndex,
        x: padX + (n.startUnit / totalUnits) * plotW + (n.units / totalUnits) * plotW * 0.5,
        y: padTop + ((hi - n.midi) / span) * plotH,
        r: n.units >= 2 ? vowelR : dimR,
        midi: n.midi,
      });

      const v1: Node[] = [];
      sequence.steps.forEach((s, i) => {
        if (s.kind === 'note') v1.push(place(s, 7, 5.5, i));
      });
      const v2: Node[] = [];
      partner?.steps.forEach((s, i) => {
        if (s.kind === 'note') v2.push(place(s, 6.5, 5, i));
      });
      return { v1, v2, w, h, lo, hi };
    };

    const draw = (now: number): void => {
      const { v1, v2, w, h, lo, hi } = layout();

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, C.bg1);
      bg.addColorStop(1, C.bg0);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (v1.length === 0 && v2.length === 0) {
        ctx.fillStyle = C.text;
        ctx.font = '14px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Type a name up top to watch your melody appear ✨', w / 2, h / 2);
        ctx.textAlign = 'left';
        return;
      }

      // Pitch grid — octave C lines, labelled in mono.
      const span = Math.max(1, hi - lo);
      const padTop = 22;
      const plotH = h - padTop - 20;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.lineWidth = 1;
      for (let m = Math.ceil(lo / 12) * 12; m <= hi; m += 12) {
        const y = padTop + ((hi - m) / span) * plotH;
        ctx.strokeStyle = C.gridC;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(w - 20, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.text;
        ctx.fillText(noteLabel(m), 4, y - 3);
      }

      // Duet voice: a clearly-visible violet line + glowing nodes (the partner melody).
      if (v2.length > 0) {
        ctx.strokeStyle = C.duet;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        v2.forEach((n, i) => {
          if (i === 0) ctx.moveTo(n.x, n.y);
          else ctx.lineTo(n.x, n.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        for (const n of v2) {
          const isActive = n.stepIndex === partnerStepRef.current;
          ctx.beginPath();
          ctx.arc(n.x, n.y, isActive ? n.r + 3 : n.r, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? '#c9bdff' : C.duet;
          ctx.shadowColor = C.duet;
          ctx.shadowBlur = isActive ? 22 : 10;
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.stroke();
        }
      }

      // Lead voice: teal signal traces.
      for (let i = 1; i < v1.length; i++) {
        const a = v1[i - 1]!;
        const b = v1[i]!;
        const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        g.addColorStop(0, C.trace);
        g.addColorStop(1, C.trace2);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const activeIdx = v1.findIndex((n) => n.stepIndex === stepRef.current);

      v1.forEach((n, i) => {
        const isActive = i === activeIdx;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isActive ? n.r + 2.5 : n.r, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? C.active : i % 2 === 0 ? C.node : C.nodeDim;
        if (isActive) {
          ctx.shadowColor = C.active;
          ctx.shadowBlur = 22;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.stroke();
      });

      // Traveling pulse along the lead.
      if (!reduced && activeIdx >= 0) {
        const prevIdx = v1.findIndex((n) => n.stepIndex === prevActive.current);
        const from = prevIdx >= 0 ? v1[prevIdx]! : v1[Math.max(0, activeIdx - 1)]!;
        const to = v1[activeIdx]!;
        const t = Math.min(1, (now - transStart.current) / 170);
        const e = 1 - Math.pow(1 - t, 3);
        ctx.beginPath();
        ctx.arc(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e, 3.4, 0, Math.PI * 2);
        ctx.fillStyle = '#eaf6ff';
        ctx.shadowColor = C.trace;
        ctx.shadowBlur = 16;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    };

    const loop = (now: number): void => {
      draw(now);
      rafRef.current = requestAnimationFrame(loop);
    };

    if (reduced) draw(performance.now());
    else rafRef.current = requestAnimationFrame(loop);

    const ro = new ResizeObserver(() => draw(performance.now()));
    ro.observe(canvas);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [sequence, partner]);

  const noteN = notesOf(sequence).length + (partner ? notesOf(partner).length : 0);
  return (
    <canvas
      ref={canvasRef}
      className="piano-roll"
      role="img"
      aria-label={`Melodic circuit for "${sequence.text || 'empty input'}"${
        partner?.text ? ` and "${partner.text}"` : ''
      } — ${noteN} notes`}
    />
  );
}
