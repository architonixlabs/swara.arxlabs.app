/**
 * The flower — the page's focal point. It opens note by note while the tune plays and rests in
 * full bloom. Before anything is typed it shows a real sample, grown from the word "Swara".
 */

import { useEffect, useMemo, useRef } from 'react';
import { buildPortrait, type Sequence } from '@swara/core';
import { selectScore, selectSequence, useStore } from '../state/store.js';
import { drawPortrait, flowerPalette, loadFlowerFont } from '../viz/portrait.js';
import { useT } from '../i18n/index.js';

interface SoundPortraitProps {
  sequence: Sequence;
  partner?: Sequence | undefined;
  /** Seconds into the tune on the audio clock, or null when nothing is playing. */
  position: () => number | null;
}

/** ~30 fps is smooth enough here and halves the work on phones. */
const FRAME_MS = 32;
const MAX_CANVAS_PX = 960;

export function SoundPortrait({
  sequence,
  partner,
  position,
}: SoundPortraitProps): React.JSX.Element {
  const state = useStore();
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');

  const portrait = useMemo(
    () => {
      if (hasNotes) return buildPortrait(selectScore(state), sequence, partner);
      const sample = { ...state, text: 'Swara', partnerText: '' };
      return buildPortrait(selectScore(sample), selectSequence(sample));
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
    ],
  );
  const palette = flowerPalette(state.scale, state.instrument);
  const { playing } = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const animate = playing && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let visible = true;
    let frame = 0;
    let last = -Infinity;

    const draw = (): void => {
      const at = animate ? position() : null;
      drawPortrait(c, canvas.width, portrait, palette, at === null ? {} : { t: at });
    };
    const tick = (now: number): void => {
      if (now - last >= FRAME_MS) {
        last = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const run = (): void => {
      cancelAnimationFrame(frame);
      if (animate && visible) frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
      const px = Math.min(MAX_CANVAS_PX, Math.round(canvas.clientWidth * devicePixelRatio));
      if (px > 0 && px !== canvas.width) {
        canvas.width = px;
        canvas.height = px;
      }
      draw();
    });
    resize.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      run();
    });
    seen.observe(canvas);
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
    };
  }, [portrait, palette, playing, position]);

  const name = state.partnerText.trim()
    ? `${state.text.trim()} × ${state.partnerText.trim()}`
    : state.text.trim();

  return (
    <div className="portrait-box">
      <canvas
        ref={canvasRef}
        className="portrait-canvas"
        role="img"
        aria-label={
          hasNotes ? t('portrait.aria', { name, n: portrait.rings.length }) : t('stage.sampleAria')
        }
      />
    </div>
  );
}
