/**
 * Sound portrait panel — the tune as a flower. It opens note by note while the tune plays and
 * rests in full bloom; it can be saved as a looping GIF, a picture or a video with the sound.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildPortrait, type Sequence } from '@swara/core';
import { selectScore, useStore } from '../state/store.js';
import {
  drawPortrait,
  flowerPalette,
  loadFlowerFont,
  renderPortraitGif,
  renderPortraitPng,
} from '../viz/portrait.js';
import { recordFlowerVideo, videoFormat } from '../video/recordVideo.js';
import { fileStem, type ExportFormat } from '../io/download.js';
import { saveAudio } from '../platform/index.js';
import { useT } from '../i18n/index.js';
import { outcomeMessage } from './saveOutcome.js';

interface SoundPortraitProps {
  sequence: Sequence;
  partner?: Sequence | undefined;
  /** Seconds into the tune on the audio clock, or null when nothing is playing. */
  position: () => number | null;
}

/** ~30 fps is smooth enough here and halves the work on phones. */
const FRAME_MS = 32;
const MAX_CANVAS_PX = 960;

type Kind = 'gif' | 'png' | 'video';

export function SoundPortrait({
  sequence,
  partner,
  position,
}: SoundPortraitProps): React.JSX.Element | null {
  const state = useStore();
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [progress, setProgress] = useState(0);

  const portrait = useMemo(
    () => buildPortrait(selectScore(state), sequence, partner),
    // Playback highlights update the store many times a second; the score only depends on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      sequence,
      partner,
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
  const hasNotes = portrait.rings.length > 0;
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

  if (!hasNotes) return null;

  const name = state.partnerText.trim()
    ? `${state.text.trim()} × ${state.partnerText.trim()}`
    : state.text.trim();

  const save = async (kind: Kind): Promise<void> => {
    setBusy(kind);
    setProgress(0);
    try {
      let bytes: Uint8Array;
      let format: ExportFormat;
      if (kind === 'gif') {
        bytes = await renderPortraitGif(portrait, palette, name, setProgress);
        format = 'gif';
      } else if (kind === 'png') {
        bytes = await renderPortraitPng(portrait, palette, name);
        format = 'png';
      } else {
        const video = await recordFlowerVideo(
          selectScore(useStore.getState()),
          portrait,
          palette,
          {
            headline: state.occasion
              ? t(`occasionTitle.${state.occasion}`, { name })
              : t('media.tagline'),
            name,
            message: state.message.trim() || undefined,
          },
          setProgress,
        );
        bytes = video.bytes;
        format = video.format.ext;
      }
      const { where } = await saveAudio(bytes, `${fileStem(state.text)}-flower.${format}`, format);
      state.showToast(outcomeMessage(t, where, t(`portrait.label.${kind}`)));
    } catch (err) {
      state.showToast(
        t('portrait.failed', { error: err instanceof Error ? err.message : String(err) }),
      );
    } finally {
      setBusy(null);
    }
  };

  const pct = Math.round(progress * 100);
  return (
    <section className="portrait" aria-label={t('portrait.region')}>
      <canvas
        ref={canvasRef}
        className="portrait-canvas"
        role="img"
        aria-label={t('portrait.aria', { name, n: portrait.rings.length })}
      />
      <div className="portrait-copy">
        <h2>{t('portrait.title')}</h2>
        <p>{t('portrait.body')}</p>
        <div className="portrait-actions">
          <button
            type="button"
            className="btn"
            disabled={busy !== null}
            title={t('portrait.gifTitle')}
            onClick={() => void save('gif')}
          >
            {busy === 'gif' ? t('portrait.making', { pct }) : t('portrait.gif')}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy !== null}
            onClick={() => void save('png')}
          >
            {busy === 'png' ? t('export.drawing') : t('portrait.png')}
          </button>
          {videoFormat() !== null && (
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              title={t('portrait.videoTitle')}
              onClick={() => void save('video')}
            >
              {busy === 'video' ? t('export.recording', { pct }) : t('portrait.video')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
