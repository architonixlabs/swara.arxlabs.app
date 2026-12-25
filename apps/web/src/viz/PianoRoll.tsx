/**
 * The note line — a playable picture of the melody. Each note is a dot carrying its letter,
 * joined by a teal→violet line; while playing, a pulse runs to each note as it sounds. Tap a dot,
 * sweep across them or use the arrow keys. A duet partner's melody shows as a second (violet) line.
 *
 * Notes never crowd: below a minimum spacing the line becomes a window with "earlier" and "later"
 * buttons, so sweeping can keep meaning "play" instead of "scroll". Respects reduced motion.
 */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Sequence, NoteStep } from '@swara/core';
import { noteLabel, sargamLabel } from '@swara/core';
import { Icon } from '../components/Icon.js';
import { useT } from '../i18n/index.js';

interface PianoRollProps {
  sequence: Sequence;
  currentStep: number | null;
  partner?: Sequence | undefined;
  partnerStep?: number | null;
  onAudition: (stepIndex: number, note: NoteStep) => void;
  /** Label the grid and notes in sargam (Sa lines) instead of Western octaves (C lines). */
  sargam?: boolean;
}

interface Dot {
  note: NoteStep;
  stepIndex: number;
  x: number;
  y: number;
}

const C = {
  bg: '#0b0f1a',
  grid: '#2b4a68',
  trace: '#25d6b0',
  trace2: '#8b7bff',
  node: '#25d6b0',
  duet: '#9d8cff',
  active: '#ff7a9c',
  ink: '#07150f',
  text: '#b9c7da',
};

/** Time the pulse takes to travel to the next note (ms). */
const PULSE_MS = 170;
/** Smallest width of a one-unit note, so 24 px dots stay clear of each other. */
const MIN_UNIT = 28;
const DOT_R = 12;
const PAD_LEFT = 38;
const PAD_RIGHT = 18;
const PAD_Y = 28;

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const notesOf = (seq: Sequence): NoteStep[] =>
  seq.steps.filter((s): s is NoteStep => s.kind === 'note');

export function PianoRoll({
  sequence,
  currentStep,
  partner,
  partnerStep = null,
  onAudition,
  sargam = false,
}: PianoRollProps): React.JSX.Element {
  const t = useT();
  const helpId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const redrawRef = useRef<() => void>(() => {});
  const pulseRef = useRef<{ from: number | null; to: number | null; start: number }>({
    from: null,
    to: null,
    start: 0,
  });
  const conductingRef = useRef(false);
  const nodeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusIndex, setFocusIndex] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [scroll, setScroll] = useState(0);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = (): void => setSize({ w: stage.clientWidth, h: stage.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  /** Every dot in content coordinates; the window is applied when drawing. */
  const layout = useMemo(() => {
    const all = [...notesOf(sequence), ...(partner ? notesOf(partner) : [])];
    const totalUnits = Math.max(sequence.totalUnits, partner?.totalUnits ?? 0);
    if (all.length === 0 || totalUnits === 0 || size.w === 0) return null;
    const midis = all.map((n) => n.midi);
    const lo = Math.min(...midis) - 1;
    const hi = Math.max(...midis) + 1;
    const unit = Math.max(MIN_UNIT, (size.w - PAD_LEFT - PAD_RIGHT) / totalUnits);
    const yOf = (midi: number): number =>
      PAD_Y + ((hi - midi) / Math.max(1, hi - lo)) * (size.h - PAD_Y * 2);
    const dots = (seq: Sequence): Dot[] =>
      seq.steps.flatMap((step, stepIndex) =>
        step.kind === 'note'
          ? [
              {
                note: step,
                stepIndex,
                x: PAD_LEFT + (step.startUnit + step.units / 2) * unit,
                y: yOf(step.midi),
              },
            ]
          : [],
      );
    return {
      lead: dots(sequence),
      duet: partner ? dots(partner) : [],
      lo,
      hi,
      yOf,
      hitWidth: Math.min(44, unit),
      contentWidth: PAD_LEFT + totalUnits * unit + PAD_RIGHT,
    };
  }, [sequence, partner, size]);

  const maxOffset = Math.max(0, Math.ceil((layout?.contentWidth ?? 0) - size.w));
  const pageBy = Math.max(MIN_UNIT, (size.w - PAD_LEFT - PAD_RIGHT) * 0.8);
  const clamp = (x: number): number => Math.min(maxOffset, Math.max(0, x));
  const inWindow = (x: number, offset: number): boolean =>
    x >= offset + PAD_LEFT - DOT_R && x <= offset + size.w - DOT_R;

  // Follow the tune, but only when it leaves the part the person chose to look at.
  const manual = clamp(scroll);
  const playingDot =
    layout?.lead.find((d) => d.stepIndex === currentStep) ??
    layout?.duet.find((d) => d.stepIndex === partnerStep);
  const offset =
    playingDot && !inWindow(playingDot.x, manual)
      ? clamp(Math.floor((playingDot.x - PAD_LEFT) / pageBy) * pageBy)
      : manual;

  const lead = layout?.lead ?? [];
  const visible = lead.map((d) => inWindow(d.x, offset));
  const tabIndexAt = visible[focusIndex] ? focusIndex : visible.indexOf(true);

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
    if (pulseRef.current.to === currentStep) return;
    pulseRef.current = { from: pulseRef.current.to, to: currentStep, start: performance.now() };
  }, [currentStep]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = prefersReducedMotion();
    const { w, h } = size;

    const line = (
      dots: readonly Dot[],
      style: (a: Dot, b: Dot) => string | CanvasGradient,
    ): void => {
      for (let i = 1; i < dots.length; i++) {
        const a = dots[i - 1]!;
        const b = dots[i]!;
        ctx.strokeStyle = style(a, b);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    };

    const draw = (now: number): void => {
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);
      if (!layout) return;

      // Octave lines (C, or Sa in sargam).
      ctx.font = '14px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 1;
      const pc = sargam ? ((sequence.root % 12) + 12) % 12 : 0;
      for (let m = Math.ceil((layout.lo - pc) / 12) * 12 + pc; m <= layout.hi; m += 12) {
        const y = layout.yOf(m);
        ctx.strokeStyle = C.grid;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w - 8, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.text;
        ctx.fillText(sargam ? sargamLabel(m, sequence.root) : noteLabel(m), 6, y - 5);
      }

      ctx.save();
      ctx.translate(-offset, 0);

      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      line(layout.duet, () => C.duet);
      ctx.setLineDash([]);
      for (const d of layout.duet) {
        const active = d.stepIndex === partnerStep;
        ctx.beginPath();
        ctx.arc(d.x, d.y, active ? 10 : 7, 0, Math.PI * 2);
        ctx.fillStyle = active ? '#d9d1ff' : C.duet;
        ctx.fill();
      }

      ctx.lineWidth = 2.5;
      line(layout.lead, (a, b) => {
        const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        g.addColorStop(0, C.trace);
        g.addColorStop(1, C.trace2);
        return g;
      });

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const d of layout.lead) {
        const active = d.stepIndex === currentStep;
        ctx.beginPath();
        ctx.arc(d.x, d.y, active ? DOT_R + 3 : DOT_R, 0, Math.PI * 2);
        ctx.fillStyle = active ? C.active : C.node;
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.font = `600 ${active ? 16 : 14}px Fredoka, system-ui, sans-serif`;
        ctx.fillText(d.note.char, d.x, d.y + 1);
      }

      const { from, to, start } = pulseRef.current;
      const b = layout.lead.find((d) => d.stepIndex === to);
      const a = layout.lead.find((d) => d.stepIndex === from);
      const progress = (now - start) / PULSE_MS;
      if (!reduced && a && b && progress < 1) {
        const e = 1 - Math.pow(1 - progress, 3);
        ctx.beginPath();
        ctx.arc(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#eaf6ff';
        ctx.fill();
      }
      ctx.restore();
    };

    // Draw only when something changes. Redrawing every frame kept a phone's CPU core busy and
    // slowed audio rendering down.
    let frame: number | null = null;
    const loop = (now: number): void => {
      draw(now);
      const moving = !reduced && now - pulseRef.current.start < PULSE_MS;
      frame = moving ? requestAnimationFrame(loop) : null;
    };
    redrawRef.current = () => {
      frame ??= requestAnimationFrame(loop);
    };
    redrawRef.current();
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [layout, size, offset, currentStep, partnerStep, sargam, sequence.root]);

  // The labels use web fonts, which may arrive after the first draw.
  useEffect(() => {
    let mounted = true;
    void document.fonts?.ready.then(() => {
      if (mounted) redrawRef.current();
    });
    return () => {
      mounted = false;
    };
  }, []);

  const moveFocus = (index: number): void => {
    const next = Math.min(lead.length - 1, Math.max(0, index));
    const { x } = lead[next]!;
    flushSync(() => {
      setFocusIndex(next);
      if (!inWindow(x, offset)) setScroll(clamp(x - size.w / 2));
    });
    nodeRefs.current[next]?.focus({ preventScroll: true });
  };

  return (
    <div
      className="circuit"
      role="group"
      aria-label={t('circuit.aria', {
        text: sequence.text || t('circuit.empty'),
        partner: partner?.text ? t('circuit.ariaPartner', { text: partner.text }) : '',
        n: lead.length + (layout?.duet.length ?? 0),
      })}
      aria-describedby={helpId}
    >
      <div ref={stageRef} className="circuit-stage">
        <canvas ref={canvasRef} className="piano-roll" aria-hidden="true" />
        {lead.map(({ note, stepIndex, x, y }, index) => (
          <button
            key={`${stepIndex}-${note.midi}`}
            ref={(element) => {
              nodeRefs.current[index] = element;
            }}
            type="button"
            className="circuit-node"
            hidden={!visible[index]}
            style={{ left: x - offset, top: y, width: layout?.hitWidth }}
            tabIndex={index === tabIndexAt ? 0 : -1}
            aria-label={t('circuit.hear', {
              char: note.char,
              source: note.source ? ` (${note.source})` : '',
              note: sargam ? sargamLabel(note.midi, sequence.root) : noteLabel(note.midi),
              long: note.units >= 2 ? t('circuit.long') : '',
            })}
            onFocus={() => setFocusIndex(index)}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              // Touch captures the pointer for the first dot; let go so a sweep reaches the rest.
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
              }
              conductingRef.current = true;
              onAudition(stepIndex, note);
            }}
            onPointerEnter={() => {
              if (conductingRef.current) onAudition(stepIndex, note);
            }}
            onClick={(event) => {
              // Keyboard-generated clicks have detail 0; pointer audition happens on pointerdown.
              if (event.detail === 0) onAudition(stepIndex, note);
            }}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
              else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = lead.length - 1;
              else return;
              event.preventDefault();
              moveFocus(next);
            }}
          />
        ))}
      </div>
      <div className="circuit-foot">
        <p id={helpId} className="hint">
          {t('circuit.help')}
        </p>
        {maxOffset > 0 && (
          <div className="circuit-pager">
            {(['earlier', 'later'] as const).map((way) => {
              const atEnd = way === 'earlier' ? offset <= 0 : offset >= maxOffset;
              return (
                <button
                  key={way}
                  type="button"
                  className="btn icon-btn"
                  aria-label={t(`circuit.${way}`)}
                  aria-disabled={atEnd}
                  onClick={() => {
                    if (!atEnd) setScroll(clamp(offset + (way === 'later' ? pageBy : -pageBy)));
                  }}
                >
                  <Icon name={way} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
