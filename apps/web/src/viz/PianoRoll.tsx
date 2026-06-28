/**
 * Animated canvas piano-roll. Renders the note model and highlights the playing step.
 * Respects `prefers-reduced-motion` (no playhead easing when reduced).
 */

import { useEffect, useRef } from 'react';
import type { Sequence, NoteStep } from '@swara/core';
import { noteLabel } from '@swara/core';

interface PianoRollProps {
  sequence: Sequence;
  currentStep: number | null;
}

const COLORS = {
  bg: '#0a0a0a',
  grid: '#1f2933',
  note: '#1abc9c',
  noteDim: '#176f5f',
  active: '#6c5ce7',
  text: '#b8c4d0',
};

export function PianoRoll({ sequence, currentStep }: PianoRollProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 800;
    const cssH = canvas.clientHeight || 240;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const notes = sequence.steps.filter((s): s is NoteStep => s.kind === 'note');
    if (notes.length === 0 || sequence.totalUnits === 0) {
      ctx.fillStyle = COLORS.text;
      ctx.font = '14px Inter, sans-serif';
      ctx.fillText('Type a name or sentence to see its melody…', 16, cssH / 2);
      return;
    }

    const midis = notes.map((n) => n.midi);
    const lo = Math.min(...midis) - 1;
    const hi = Math.max(...midis) + 1;
    const span = Math.max(1, hi - lo);
    const padX = 12;
    const usableW = cssW - padX * 2;
    const usableH = cssH - 28;
    const unitW = usableW / sequence.totalUnits;
    const rowH = usableH / span;

    // Horizontal pitch grid lines + labels for octave Cs.
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.font = '10px Inter, sans-serif';
    for (let m = lo; m <= hi; m++) {
      const y = 14 + (hi - m) * rowH;
      if (m % 12 === 0) {
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(cssW - padX, y);
        ctx.stroke();
        ctx.fillStyle = COLORS.text;
        ctx.fillText(noteLabel(m), 2, y - 2);
      }
    }

    // Note blocks.
    let noteIdx = 0;
    for (const step of sequence.steps) {
      if (step.kind !== 'note') continue;
      const x = padX + step.startUnit * unitW;
      const w = Math.max(2, step.units * unitW - 2);
      const y = 14 + (hi - step.midi) * rowH;
      const h = Math.max(3, rowH - 2);
      const isActive = currentStep !== null && sequence.steps.indexOf(step) === currentStep;
      ctx.fillStyle = isActive ? COLORS.active : noteIdx % 2 === 0 ? COLORS.note : COLORS.noteDim;
      ctx.fillRect(x, y, w, h);
      noteIdx++;
    }

    // Playhead.
    if (currentStep !== null && sequence.steps[currentStep]) {
      const step = sequence.steps[currentStep]!;
      const x = padX + step.startUnit * unitW;
      ctx.strokeStyle = COLORS.active;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x, cssH - 14);
      ctx.stroke();
    }
  }, [sequence, currentStep]);

  return (
    <canvas
      ref={canvasRef}
      className="piano-roll"
      role="img"
      aria-label={`Piano roll for "${sequence.text || 'empty input'}"`}
      style={{ width: '100%', height: 240, display: 'block', borderRadius: 'var(--radius)' }}
    />
  );
}
