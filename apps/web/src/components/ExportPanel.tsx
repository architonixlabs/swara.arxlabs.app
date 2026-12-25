/** Export panel — WAV / MP3 / ringtone, saved via the active platform (web/Android/iOS/Tauri). */

import { useState } from 'react';
import {
  selectScore,
  selectSequence,
  selectPartnerSequence,
  useStore,
  type RingtoneLength,
} from '../state/store.js';
import { recordTuneVideo, videoFormat } from '../video/recordVideo.js';
import { renderKeepsake } from '../viz/keepsake.js';
import { printImage } from '../io/print.js';
import { selectShareState } from '../state/store.js';
import { useT, type Translate } from '../i18n/index.js';

/** A save outcome as a toast, e.g. "Saved MIDI" / "MIDI save cancelled". */
function outcomeMessage(t: Translate, where: SaveResult['where'], label: string): string {
  if (where === 'shared') return t('export.shared', { label });
  if (where === 'downloaded') return t('export.downloaded', { label });
  if (where === 'saved') return t('export.saved', { label });
  return t('export.cancelled', { label });
}
import { encodeMidi, encodeTunePath } from '@swara/core';
import { exportWav, exportMp3, exportRingtone } from '../audio/offlineRender.js';
import { fileStem } from '../io/download.js';
import {
  getPlatform,
  saveAudio,
  canSetRingtone,
  setAsRingtone,
  shareOrigin,
  type SaveResult,
} from '../platform/index.js';
import { RingtoneGuide } from './RingtoneGuide.js';

const RINGTONE_LENGTHS: readonly RingtoneLength[] = [5, 15, 25, 30];

export function ExportPanel(): React.JSX.Element {
  const text = useStore((s) => s.text);
  const ringtoneLength = useStore((s) => s.ringtoneLength);
  const setRingtoneLength = useStore((s) => s.setRingtoneLength);
  const showToast = useStore((s) => s.showToast);
  const [busy, setBusy] = useState<string | null>(null);
  const [videoProgress, setVideoProgress] = useState(0);
  const platform = getPlatform();
  const canRecordVideo = videoFormat() !== null;
  const t = useT();

  const guard = (): ReturnType<typeof selectScore> | null => {
    const score = selectScore(useStore.getState());
    if (score.events.length === 0) {
      showToast(t('export.empty'));
      return null;
    }
    return score;
  };

  const run = async (kind: 'wav' | 'mp3'): Promise<void> => {
    const score = guard();
    if (!score) return;
    setBusy(kind);
    try {
      const stem = fileStem(text);
      const bytes = kind === 'wav' ? await exportWav(score) : await exportMp3(score);
      const { where } = await saveAudio(bytes, `${stem}.${kind}`, kind);
      showToast(outcomeMessage(t, where, kind.toUpperCase()));
    } catch (err) {
      showToast(t('export.failed', { error: err instanceof Error ? err.message : String(err) }));
    } finally {
      setBusy(null);
    }
  };

  const saveMidi = async (): Promise<void> => {
    const score = guard();
    if (!score) return;
    setBusy('mid');
    try {
      const { where } = await saveAudio(
        encodeMidi(score, text.trim() || 'Swara'),
        `${fileStem(text)}.mid`,
        'mid',
      );
      showToast(outcomeMessage(t, where, 'MIDI'));
    } catch (err) {
      showToast(t('export.failed', { error: err instanceof Error ? err.message : String(err) }));
    } finally {
      setBusy(null);
    }
  };

  const saveVideo = async (): Promise<void> => {
    const score = guard();
    if (!score) return;
    setBusy('video');
    setVideoProgress(0);
    try {
      const s = useStore.getState();
      const display = s.partnerText.trim() ? `${s.text} × ${s.partnerText}` : s.text;
      const { bytes, format } = await recordTuneVideo(
        score,
        selectSequence(s),
        selectPartnerSequence(s),
        {
          headline: s.occasion
            ? t(`occasionTitle.${s.occasion}`, { name: display })
            : t('media.tagline'),
          name: display,
          message: s.message.trim() || undefined,
        },
        setVideoProgress,
      );
      const { where } = await saveAudio(bytes, `${fileStem(text)}.${format.ext}`, format.ext);
      showToast(outcomeMessage(t, where, t('export.label.video')));
    } catch (err) {
      showToast(
        t('export.videoFailed', { error: err instanceof Error ? err.message : String(err) }),
      );
    } finally {
      setBusy(null);
    }
  };

  /** Render the A4 keepsake for the current tune. */
  const keepsakeBytes = (): Promise<Uint8Array> => {
    const s = useStore.getState();
    const display = s.partnerText.trim() ? `${s.text} × ${s.partnerText}` : s.text;
    return renderKeepsake({
      lead: selectSequence(s),
      headline: s.occasion
        ? t(`occasionTitle.${s.occasion}`, { name: display })
        : t('media.songOf'),
      name: display,
      message: s.message.trim() || undefined,
      details: t('media.details', {
        mood: t(`mood.${s.scale}`),
        key: s.key,
        instrument: t(`instrument.${s.instrument}`),
        bpm: s.tempo,
      }),
      url: `${shareOrigin()}${encodeTunePath(selectShareState(s))}`,
    });
  };

  const saveKeepsake = async (print: boolean): Promise<void> => {
    if (!guard()) return;
    setBusy('keepsake');
    try {
      const bytes = await keepsakeBytes();
      if (print) {
        await printImage(bytes, t('media.keepsakeAlt', { name: text }));
      } else {
        const { where } = await saveAudio(bytes, `${fileStem(text)}-keepsake.png`, 'png');
        showToast(outcomeMessage(t, where, t('export.label.keepsake')));
      }
    } catch (err) {
      showToast(
        t('export.keepsakeFailed', { error: err instanceof Error ? err.message : String(err) }),
      );
    } finally {
      setBusy(null);
    }
  };

  const makeRingtone = async (asRingtone: boolean): Promise<void> => {
    const score = guard();
    if (!score) return;
    setBusy('ringtone');
    try {
      const stem = fileStem(text);
      const bytes = await exportRingtone(score, ringtoneLength);
      const filename = `${stem}-${ringtoneLength === 5 ? 'alert' : 'ringtone'}.mp3`;
      if (asRingtone && canSetRingtone()) {
        const ok = await setAsRingtone(bytes, filename);
        if (ok) {
          showToast(t('export.ringtoneSet'));
        } else {
          const { where } = await saveAudio(bytes, filename, 'mp3');
          showToast(
            where === 'cancelled'
              ? t('export.ringtoneCancelled')
              : t('export.ringtoneFallback', {
                  outcome: outcomeMessage(t, where, t('export.label.ringtone')).toLowerCase(),
                }),
          );
        }
      } else {
        const { where } = await saveAudio(bytes, filename, 'mp3');
        showToast(outcomeMessage(t, where, t('export.label.ringtone')));
      }
    } catch (err) {
      showToast(t('export.failed', { error: err instanceof Error ? err.message : String(err) }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="export" aria-label={t('export.region')}>
      <h2>{t('export.title')}</h2>
      <div className="export-row">
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() => void run('wav')}
        >
          {busy === 'wav' ? t('export.rendering') : t('export.wav')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() => void run('mp3')}
        >
          {busy === 'mp3' ? t('export.rendering') : t('export.mp3')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          title={t('export.midiTitle')}
          onClick={() => void saveMidi()}
        >
          {busy === 'mid' ? t('export.writing') : t('export.midi')}
        </button>
        {canRecordVideo && (
          <button
            type="button"
            className="btn"
            disabled={busy !== null}
            title={t('export.videoTitle')}
            onClick={() => void saveVideo()}
          >
            {busy === 'video'
              ? t('export.recording', { pct: Math.round(videoProgress * 100) })
              : t('export.video')}
          </button>
        )}
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          title={t('export.keepsakeTitle')}
          onClick={() => void saveKeepsake(false)}
        >
          {busy === 'keepsake' ? t('export.drawing') : t('export.keepsake')}
        </button>
        {platform === 'web' && (
          <button
            type="button"
            className="btn ghost"
            disabled={busy !== null}
            onClick={() => void saveKeepsake(true)}
          >
            {t('export.print')}
          </button>
        )}
        <div className="ringtone-group">
          <label htmlFor="ringlen">{t('export.ringtone')}</label>
          <select
            id="ringlen"
            value={ringtoneLength}
            onChange={(e) => setRingtoneLength(Number(e.target.value) as RingtoneLength)}
          >
            {RINGTONE_LENGTHS.map((l) => (
              <option key={l} value={l}>
                {l === 5 ? t('export.alert') : t('export.seconds', { n: l })}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn primary"
            disabled={busy !== null}
            onClick={() => void makeRingtone(false)}
          >
            {busy === 'ringtone' ? t('export.rendering') : t('export.saveRingtone')}
          </button>
          {canSetRingtone() && (
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              onClick={() => void makeRingtone(true)}
            >
              {t('export.setRingtone')}
            </button>
          )}
        </div>
      </div>
      <div className="export-hint" data-testid="ringtone-hint">
        {t(`export.hint.${platform}`)} <RingtoneGuide />
      </div>
    </section>
  );
}
