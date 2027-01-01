/**
 * The flower in its scene — the page's focal point. It opens note by note while the tune plays and
 * rests in full bloom. Before anything is typed it shows a real sample, grown from the word "Swara".
 *
 * The scene moves for a few seconds when it first appears and while the tune plays, then holds
 * still: nothing on the page moves for ever by itself (ADR-0015).
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  buildPortrait,
  paintFlower,
  paintFriends,
  paintHalo,
  paintNoteShapes,
  paintScene,
  sceneEnergy,
  sceneFor,
  SCENES,
  STILL_CLOCK,
  type Sequence,
} from '@swara/core';
import { selectScore, selectSequence, useStore } from '../state/store.js';
import type { DepthStage } from '../viz/depth/DepthStage.js';
import { loadDepth } from '../viz/depth/index.js';
import { flowerPalette, loadFlowerFont } from '../viz/portrait.js';
import { useT } from '../i18n/index.js';

interface SoundPortraitProps {
  sequence: Sequence;
  partner?: Sequence | undefined;
  /** Seconds into the tune on the audio clock, or null when nothing is playing. */
  position: () => number | null;
  /** Words over the sky, above the flower. */
  children?: ReactNode;
}

/** ~30 fps is smooth enough here and halves the work on phones. */
const FRAME_MS = 32;
const MAX_CANVAS_PX = 900_000;
/** How long a new scene moves by itself, in seconds. */
const ENTRANCE_SEC = 2.6;
/** Slower than this between frames, on average, and the 3D flower gives up sharpness, then depth. */
const SLOW_MS = 42;
const SAMPLE_FRAMES = 40;

export function SoundPortrait({
  sequence,
  partner,
  position,
  children,
}: SoundPortraitProps): React.JSX.Element {
  const state = useStore();
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');
  const scene = sceneFor(state.occasion, state.scale, state.instrument);

  const { portrait, score } = useMemo(
    () => {
      if (hasNotes) {
        const played = selectScore(state);
        return { portrait: buildPortrait(played, sequence, partner), score: played };
      }
      const sample = { ...state, text: 'Swara', partnerText: '', greeting: false };
      const played = selectScore(sample);
      return { portrait: buildPortrait(played, selectSequence(sample)), score: played };
    },
    // Playback highlights update the store many times a second; the score only depends on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      hasNotes,
      sequence,
      partner,
      state.scale,
      state.key,
      state.tempo,
      state.swingPercent,
      state.instrument,
      state.chords,
      state.drums,
      state.harmony,
      state.structure,
      state.occasion,
      state.greeting,
    ],
  );
  const palette = useMemo(
    () => ({ ...flowerPalette(state.scale, state.instrument), ground: SCENES[scene].base }),
    [state.scale, state.instrument, scene],
  );
  const { playing, depth: wantsDepth } = state;
  // The flat flower shows at once; the one in depth takes over when its renderer has arrived.
  const [loaded, setLoaded] = useState<DepthStage | null>(null);
  const [tooSlow, setTooSlow] = useState(false);
  /** Of moving frames only: a flower at rest, and everything saved, is always sharp. */
  const sharpness = useRef(1);
  useEffect(() => {
    if (!wantsDepth) return;
    let live = true;
    void loadDepth().then((stage) => {
      if (live) setLoaded(stage);
    });
    return () => {
      live = false;
    };
  }, [wantsDepth]);
  const depth = wantsDepth && !tooSlow ? loaded : null;
  /** When the scene on screen first appeared, so that it makes its entrance once. */
  const entrance = useRef<{ scene: string; from: number | null }>({ scene: '', from: null });

  useEffect(() => {
    const canvas = canvasRef.current;
    const spot = spotRef.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !spot || !c) return;
    const moves = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animate = playing && moves;
    if (entrance.current.scene !== scene) entrance.current = { scene, from: null };
    const beats = score.events.filter((e) => e.type === 'drum' && e.accent).map((e) => e.time);
    let visible = true;
    let frame = 0;
    let last = -Infinity;
    let ratio = 1;

    /** Seconds the entrance still has to go; it ends exactly on the resting picture. */
    const entering = (now: number): number => {
      if (!moves) return 0;
      const e = entrance.current;
      e.from ??= now;
      return Math.max(0, ENTRANCE_SEC - (now - e.from) / 1000);
    };
    const draw = (now = performance.now()): void => {
      const w = canvas.width / ratio;
      const h = canvas.height / ratio;
      const at = animate ? position() : null;
      const clock = at === null ? STILL_CLOCK - entering(now) : STILL_CLOCK + Math.max(0, at);
      const energy = at === null ? undefined : sceneEnergy(beats, score.sections, at);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      const moment =
        at === null || energy === undefined
          ? { clock }
          : { clock, energy, beat: Math.max(0, at) / (2 * score.unit) };
      paintScene(c, w, h, scene, moment);
      const x = spot.offsetLeft + spot.offsetWidth / 2;
      const y = spot.offsetTop + spot.offsetHeight / 2;
      const r = Math.min(spot.offsetWidth, spot.offsetHeight) * 0.43;
      paintHalo(c, scene, x, y, r);
      const t = at ?? Infinity;
      const clear = at === null ? 1 : sharpness.current;
      const at3d = { scene, portrait, palette, w, h, x, y, radius: r, moment, t, sharpness: clear };
      if (depth?.paint(c, at3d)) return;
      paintNoteShapes(c, portrait, palette, x, y, r, t);
      paintFlower(c, portrait, palette, x, y, r, at === null ? {} : { t: at });
      paintFriends(c, scene, w, x, y, r, moment);
    };
    let before = 0;
    let frames = 0;
    let spent = 0;
    /** Notice a device that cannot keep up. Long gaps are a hidden tab, not slow drawing. */
    const keepUp = (now: number): void => {
      const gap = now - before;
      before = now;
      if (!depth || gap > 400) return;
      spent += gap;
      if (++frames < SAMPLE_FRAMES) return;
      if (spent / frames > SLOW_MS) {
        if (sharpness.current > 0.7) sharpness.current = 0.65;
        else setTooSlow(true);
      }
      frames = 0;
      spent = 0;
    };
    const tick = (now: number): void => {
      if (animate) keepUp(now);
      if (now - last >= FRAME_MS) {
        last = now;
        draw(now);
      }
      if (animate || entering(now) > 0) frame = requestAnimationFrame(tick);
      else draw(now);
    };
    const run = (): void => {
      cancelAnimationFrame(frame);
      if (visible && (animate || entering(performance.now()) > 0)) {
        frame = requestAnimationFrame(tick);
      }
    };

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (w === 0 || h === 0) return;
      ratio = Math.min(devicePixelRatio, Math.sqrt(MAX_CANVAS_PX / (w * h)));
      const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)];
      if (pw !== canvas.width || ph !== canvas.height) {
        canvas.width = pw;
        canvas.height = ph;
      }
      draw();
    });
    resize.observe(canvas);
    resize.observe(spot);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      run();
    });
    seen.observe(canvas);
    const unwatch = depth?.watch(() => draw());
    let live = true;
    void loadFlowerFont().then(() => {
      if (live) draw();
    });
    run();
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      unwatch?.();
    };
  }, [portrait, score, palette, scene, playing, position, depth]);

  const name = state.partnerText.trim()
    ? `${state.text.trim()} × ${state.partnerText.trim()}`
    : state.text.trim();

  return (
    <div
      className={`portrait-box${wantsDepth ? ' has-floor' : ''}`}
      data-scene={scene}
      data-depth={depth ? 'on' : 'off'}
    >
      <canvas
        ref={canvasRef}
        className="portrait-canvas"
        role="img"
        aria-label={
          hasNotes ? t('portrait.aria', { name, n: portrait.rings.length }) : t('stage.sampleAria')
        }
      />
      {children}
      <div ref={spotRef} className="flower-spot" />
    </div>
  );
}
