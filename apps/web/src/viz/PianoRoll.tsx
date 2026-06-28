/**
 * The "Melodic Circuit" — Swara's signature visualization. Each note is a node on a board;
 * consecutive notes are wired by a teal→violet signal trace; while playing, a pulse flows along
 * the trace to each note as it sounds and the live node glows. Ties the brand (node networks /
 * circuit traces) to the subject (a melody). Respects `prefers-reduced-motion`.
 */

import { useEffect, useRef } from 'react';
import type { Sequence, NoteStep } from '@swara/core';
import { noteLabel } from '@swara/core';

interface PianoRollProps {
  sequence: Sequence;
  currentStep: number | null;
}

interface Node {
  stepIndex: number;
  x: number;
  y: number;
  r: number;
  midi: number;
  vowel: boolean;
}

const C = {
  bg0: '#0a121d',
  bg1: '#0e1722',
  grid: '#16202e',
  gridC: '#22405b',
  trace: '#1abc9c',
  trace2: '#6c5ce7',
  node: '#2bd4b4',
  nodeDim: '#157f6b',
  active: '#8b78ff',
  text: '#6b7a8d',
  textBright: '#b8c4d0',
};

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function PianoRoll({ sequence, currentStep }: PianoRollProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(currentStep);
  const rafRef = useRef<number | null>(null);
  // Pulse transition state: from previous active node to the current one.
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = prefersReducedMotion();

    const layout = (): { nodes: Node[]; w: number; h: number; lo: number; hi: number } => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 900;
      const h = canvas.clientHeight || 260;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const seq = sequence;
      const notes = seq.steps.filter((s): s is NoteStep => s.kind === 'note');
      if (!notes.length || seq.totalUnits === 0) return { nodes: [], w, h, lo: 60, hi: 72 };

      const midis = notes.map((n) => n.midi);
      const lo = Math.min(...midis) - 1;
      const hi = Math.max(...midis) + 1;
      const span = Math.max(1, hi - lo);
      const padX = 26;
      const padTop = 22;
      const padBot = 20;
      const plotW = w - padX * 2;
      const plotH = h - padTop - padBot;

      const nodes: Node[] = [];
      seq.steps.forEach((s, stepIndex) => {
        if (s.kind !== 'note') return;
        const cx =
          padX + (s.startUnit / seq.totalUnits) * plotW + (s.units / seq.totalUnits) * plotW * 0.5;
        const cy = padTop + ((hi - s.midi) / span) * plotH;
        const vowel = s.units >= 2;
        nodes.push({ stepIndex, x: cx, y: cy, r: vowel ? 7 : 5.5, midi: s.midi, vowel });
      });
      return { nodes, w, h, lo, hi };
    };

    const draw = (now: number): void => {
      const { nodes, w, h, lo, hi } = layout();

      // Board background.
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, C.bg1);
      bg.addColorStop(1, C.bg0);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (!nodes.length) {
        ctx.fillStyle = C.text;
        ctx.font = '14px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Type a name to see it become a melody…', w / 2, h / 2);
        ctx.textAlign = 'left';
        return;
      }

      // Pitch grid — octave C lines labelled in mono.
      const span = Math.max(1, hi - lo);
      const padTop = 22;
      const plotH = h - padTop - 20;
      ctx.lineWidth = 1;
      ctx.font = '10px "JetBrains Mono", monospace';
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

      // Signal traces between consecutive notes.
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1]!;
        const b = nodes[i]!;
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

      const activeIdx = nodes.findIndex((n) => n.stepIndex === stepRef.current);

      // Nodes.
      nodes.forEach((n, i) => {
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
        // thin ring for definition
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.stroke();
      });

      // Traveling pulse: flows from the previous active node to the current one.
      if (!reduced && activeIdx >= 0) {
        const prevStep = prevActive.current;
        const prevIdx = nodes.findIndex((n) => n.stepIndex === prevStep);
        const from = prevIdx >= 0 ? nodes[prevIdx]! : nodes[Math.max(0, activeIdx - 1)]!;
        const to = nodes[activeIdx]!;
        const t = Math.min(1, (now - transStart.current) / 170);
        const e = 1 - Math.pow(1 - t, 3);
        const px = from.x + (to.x - from.x) * e;
        const py = from.y + (to.y - from.y) * e;
        ctx.beginPath();
        ctx.arc(px, py, 3.4, 0, Math.PI * 2);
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

    if (reduced) {
      draw(performance.now());
    } else {
      rafRef.current = requestAnimationFrame(loop);
    }

    const ro = new ResizeObserver(() => draw(performance.now()));
    ro.observe(canvas);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [sequence]);

  return (
    <canvas
      ref={canvasRef}
      className="piano-roll"
      role="img"
      aria-label={`Melodic circuit for "${sequence.text || 'empty input'}" — ${
        sequence.steps.filter((s) => s.kind === 'note').length
      } notes`}
    />
  );
}
