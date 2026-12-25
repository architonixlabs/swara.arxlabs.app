/**
 * The "Melodic Circuit" — Swara's signature visualization. Each note is a node on a board;
 * consecutive notes are wired by a teal→violet signal trace; while playing, a pulse flows along
 * the trace to each note as it sounds and the live node glows. A duet partner's melody overlays
 * as a second (violet) voice. Ties the brand (node networks / circuit traces) to the subject (a
 * melody). Respects `prefers-reduced-motion`.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Sequence, NoteStep } from '@swara/core';
import { noteLabel, sargamLabel } from '@swara/core';
import { useT } from '../i18n/index.js';

interface PianoRollProps {
  sequence: Sequence;
  currentStep: number | null;
  partner?: Sequence | undefined;
  partnerStep?: number | null;
  /** Play a single lead node. The circuit remains useful without this callback. */
  onAudition?: (stepIndex: number, note: NoteStep) => void;
  /** Label the grid and nodes in sargam (Sa lines) instead of Western octaves (C lines). */
  sargam?: boolean;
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

/** Time the pulse takes to travel to the next note (ms). */
const PULSE_MS = 170;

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
  onAudition,
  sargam = false,
}: PianoRollProps): React.JSX.Element {
  const t = useT();
  const placeholder = t('circuit.placeholder');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(currentStep);
  const partnerStepRef = useRef(partnerStep ?? null);
  const redrawRef = useRef<() => void>(() => {});
  const prevActive = useRef<number | null>(null);
  const transStart = useRef(0);
  const conductingRef = useRef(false);
  const nodeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusIndex, setFocusIndex] = useState(0);

  const interactiveNotes = useMemo(() => {
    const lead = notesOf(sequence);
    const duet = partner ? notesOf(partner) : [];
    const all = [...lead, ...duet];
    const totalUnits = Math.max(sequence.totalUnits, partner?.totalUnits ?? 0);
    if (lead.length === 0 || all.length === 0 || totalUnits === 0) return [];
    const midis = all.map((note) => note.midi);
    const lo = Math.min(...midis) - 1;
    const hi = Math.max(...midis) + 1;
    const span = Math.max(1, hi - lo);
    return sequence.steps.flatMap((step, stepIndex) =>
      step.kind === 'note'
        ? [
            {
              note: step,
              stepIndex,
              left: 5.5 + ((step.startUnit + step.units * 0.5) / totalUnits) * 89,
              top: 8 + ((hi - step.midi) / span) * 85,
            },
          ]
        : [],
    );
  }, [sequence, partner]);

  const safeFocusIndex = Math.min(focusIndex, Math.max(0, interactiveNotes.length - 1));

  useEffect(() => {
    const finishConducting = (): void => {
      conductingRef.current = false;
    };
    window.addEventListener('pointerup', finishConducting);
    window.addEventListener('pointercancel', finishConducting);
    return () => {
      window.removeEventListener('pointerup', finishConducting);
      window.removeEventListener('pointercancel', finishConducting);
    };
  }, []);

  useEffect(() => {
    if (stepRef.current !== currentStep) {
      prevActive.current = stepRef.current;
      transStart.current = performance.now();
      stepRef.current = currentStep;
      redrawRef.current();
    }
  }, [currentStep]);

  useEffect(() => {
    partnerStepRef.current = partnerStep ?? null;
    redrawRef.current();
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
      const padX = w * 0.055;
      const padTop = h * 0.08;
      const plotW = w * 0.89;
      const plotH = h * 0.85;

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
        ctx.fillText(placeholder, w / 2, h / 2);
        ctx.textAlign = 'left';
        return;
      }

      // Pitch grid — octave lines (C, or Sa in sargam), labelled in mono.
      const span = Math.max(1, hi - lo);
      const padTop = h * 0.08;
      const plotH = h * 0.85;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.lineWidth = 1;
      const pc = sargam ? ((sequence.root % 12) + 12) % 12 : 0;
      for (let m = Math.ceil((lo - pc) / 12) * 12 + pc; m <= hi; m += 12) {
        const y = padTop + ((hi - m) / span) * plotH;
        ctx.strokeStyle = C.gridC;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(w - 20, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.text;
        ctx.fillText(sargam ? sargamLabel(m, sequence.root) : noteLabel(m), 4, y - 3);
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
        const t = Math.min(1, (now - transStart.current) / PULSE_MS);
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

    // Draw only when something changes. Redrawing every frame kept a phone's CPU core busy and
    // slowed audio rendering down.
    let frame: number | null = null;
    const loop = (now: number): void => {
      draw(now);
      const moving = !reduced && now - transStart.current < PULSE_MS;
      frame = moving ? requestAnimationFrame(loop) : null;
    };
    const redraw = (): void => {
      frame ??= requestAnimationFrame(loop);
    };
    redrawRef.current = redraw;
    redraw();
    // The labels use web fonts, which may arrive after the first draw.
    let mounted = true;
    void document.fonts?.ready.then(() => {
      if (mounted) redraw();
    });

    const ro = new ResizeObserver(() => draw(performance.now()));
    ro.observe(canvas);

    return () => {
      mounted = false;
      if (frame !== null) cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [sequence, partner, sargam, placeholder]);

  const noteN = notesOf(sequence).length + (partner ? notesOf(partner).length : 0);
  return (
    <div
      className="circuit"
      role="group"
      aria-label={t('circuit.aria', {
        text: sequence.text || t('circuit.empty'),
        partner: partner?.text ? t('circuit.ariaPartner', { text: partner.text }) : '',
        n: noteN,
      })}
      aria-describedby="circuit-summary"
    >
      <div className="circuit-stage">
        <canvas ref={canvasRef} className="piano-roll" aria-hidden="true" />
        {interactiveNotes.map(({ note, stepIndex, left, top }, index) => (
          <button
            key={`${stepIndex}-${note.midi}`}
            ref={(element) => {
              nodeRefs.current[index] = element;
            }}
            type="button"
            className={`circuit-node${stepIndex === currentStep ? ' is-active' : ''}`}
            style={{ left: `${left}%`, top: `${top}%` }}
            tabIndex={index === safeFocusIndex ? 0 : -1}
            aria-label={t('circuit.hear', {
              char: note.char,
              source: note.source ? ` (${note.source})` : '',
              note: sargam ? sargamLabel(note.midi, sequence.root) : noteLabel(note.midi),
              long: note.units >= 2 ? t('circuit.long') : '',
            })}
            onFocus={() => setFocusIndex(index)}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              conductingRef.current = true;
              onAudition?.(stepIndex, note);
            }}
            onPointerEnter={() => {
              if (conductingRef.current) onAudition?.(stepIndex, note);
            }}
            onClick={(event) => {
              // Keyboard-generated clicks have detail 0; pointer audition happens on pointerdown.
              if (event.detail === 0) onAudition?.(stepIndex, note);
            }}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
              else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = interactiveNotes.length - 1;
              else return;
              event.preventDefault();
              const bounded = Math.min(interactiveNotes.length - 1, Math.max(0, next));
              setFocusIndex(bounded);
              nodeRefs.current[bounded]?.focus();
            }}
          >
            <span aria-hidden="true">{note.char}</span>
          </button>
        ))}
      </div>
      <div className="circuit-caption">
        <p id="circuit-summary">
          <strong>{noteN ? t('circuit.nodes', { n: noteN }) : t('circuit.waiting')}</strong>
          <span>{noteN ? t('circuit.help') : t('circuit.helpEmpty')}</span>
        </p>
      </div>
    </div>
  );
}
