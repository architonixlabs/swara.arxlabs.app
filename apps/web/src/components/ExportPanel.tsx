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
import { encodeMidi, occasionTitle, isRaga, encodeTunePath } from '@swara/core';
import { exportWav, exportMp3, exportRingtone } from '../audio/offlineRender.js';
import { fileStem } from '../io/download.js';
import {
  getPlatform,
  saveAudio,
  canSetRingtone,
  setAsRingtone,
  type SaveResult,
} from '../platform/index.js';
import { RingtoneGuide } from './RingtoneGuide.js';

const RINGTONE_LENGTHS: readonly RingtoneLength[] = [5, 15, 25, 30];

const lengthLabel = (l: RingtoneLength): string => (l === 5 ? '5s · alert' : `${l}s`);

const PLATFORM_HINT: Record<string, string> = {
  web: 'Save the file, then set it as a ringtone in your OS settings.',
  tauri: 'Choose where to save, then set it as a ringtone in Windows settings.',
  android:
    'Save or share the tone, or tap “Set as ringtone”; Android asks for permission only when needed.',
  ios: 'Apple blocks programmatic ringtones. Save or share the MP3, import it into GarageBand, then Share → Ringtone.',
};

function outcomeMessage(where: SaveResult['where'], label: string): string {
  if (where === 'shared') return `Shared ${label}`;
  if (where === 'downloaded') return `Downloaded ${label}`;
  if (where === 'saved') return `Saved ${label}`;
  return `${label} save cancelled`;
}

export function ExportPanel(): React.JSX.Element {
  const text = useStore((s) => s.text);
  const ringtoneLength = useStore((s) => s.ringtoneLength);
  const setRingtoneLength = useStore((s) => s.setRingtoneLength);
  const showToast = useStore((s) => s.showToast);
  const [busy, setBusy] = useState<string | null>(null);
  const [videoProgress, setVideoProgress] = useState(0);
  const platform = getPlatform();
  const canRecordVideo = videoFormat() !== null;

  const guard = (): ReturnType<typeof selectScore> | null => {
    const score = selectScore(useStore.getState());
    if (score.events.length === 0) {
      showToast('Type a name first, then I can make this! 🎤');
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
      showToast(outcomeMessage(where, kind.toUpperCase()));
    } catch (err) {
      showToast(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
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
      showToast(outcomeMessage(where, 'MIDI'));
    } catch (err) {
      showToast(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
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
          headline: s.occasion ? occasionTitle(s.occasion, display) : 'hear your name as music',
          name: display,
          message: s.message.trim() || undefined,
        },
        setVideoProgress,
      );
      const { where } = await saveAudio(bytes, `${fileStem(text)}.${format.ext}`, format.ext);
      showToast(outcomeMessage(where, 'video'));
    } catch (err) {
      showToast(`Video failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  };

  /** Render the A4 keepsake for the current tune. */
  const keepsakeBytes = (): Promise<Uint8Array> => {
    const s = useStore.getState();
    const display = s.partnerText.trim() ? `${s.text} × ${s.partnerText}` : s.text;
    const mood = isRaga(s.scale)
      ? `Raga ${s.scale[0]!.toUpperCase()}${s.scale.slice(1)}`
      : s.scale.replace('-', ' ');
    return renderKeepsake({
      lead: selectSequence(s),
      headline: s.occasion ? occasionTitle(s.occasion, display) : 'The song of',
      name: display,
      message: s.message.trim() || undefined,
      details: `${mood} · key of ${s.key} · ${s.instrument} · ${s.tempo} bpm`,
      url: `${window.location.origin}${encodeTunePath(selectShareState(s))}`,
    });
  };

  const saveKeepsake = async (print: boolean): Promise<void> => {
    if (!guard()) return;
    setBusy('keepsake');
    try {
      const bytes = await keepsakeBytes();
      if (print) {
        await printImage(bytes, `Swara keepsake for ${text}`);
      } else {
        const { where } = await saveAudio(bytes, `${fileStem(text)}-keepsake.png`, 'png');
        showToast(outcomeMessage(where, 'keepsake'));
      }
    } catch (err) {
      showToast(`Keepsake failed: ${err instanceof Error ? err.message : String(err)}`);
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
          showToast('Ringtone set as default');
        } else {
          const { where } = await saveAudio(bytes, filename, 'mp3');
          showToast(
            where === 'cancelled'
              ? 'Ringtone was not set; save cancelled'
              : `Could not set ringtone — ${outcomeMessage(where, 'ringtone').toLowerCase()} instead`,
          );
        }
      } else {
        const { where } = await saveAudio(bytes, filename, 'mp3');
        showToast(outcomeMessage(where, 'ringtone'));
      }
    } catch (err) {
      showToast(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="export" aria-label="Export">
      <h2>Export</h2>
      <div className="export-row">
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() => void run('wav')}
        >
          {busy === 'wav' ? 'Rendering…' : 'Save WAV'}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() => void run('mp3')}
        >
          {busy === 'mp3' ? 'Rendering…' : 'Save MP3'}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          title="Notes for GarageBand, FL Studio, MuseScore or any DAW"
          onClick={() => void saveMidi()}
        >
          {busy === 'mid' ? 'Writing…' : 'Save MIDI'}
        </button>
        {canRecordVideo && (
          <button
            type="button"
            className="btn"
            disabled={busy !== null}
            title="A portrait video of the circuit playing — for WhatsApp Status, Reels and Shorts"
            onClick={() => void saveVideo()}
          >
            {busy === 'video' ? `Recording… ${Math.round(videoProgress * 100)}%` : '🎬 Save video'}
          </button>
        )}
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          title="An A4 sheet: your name on a staff with sargam, and a QR code that plays it"
          onClick={() => void saveKeepsake(false)}
        >
          {busy === 'keepsake' ? 'Drawing…' : '📄 Save keepsake'}
        </button>
        {platform === 'web' && (
          <button
            type="button"
            className="btn ghost"
            disabled={busy !== null}
            onClick={() => void saveKeepsake(true)}
          >
            🖨 Print keepsake
          </button>
        )}
        <div className="ringtone-group">
          <label htmlFor="ringlen">Ringtone</label>
          <select
            id="ringlen"
            value={ringtoneLength}
            onChange={(e) => setRingtoneLength(Number(e.target.value) as RingtoneLength)}
          >
            {RINGTONE_LENGTHS.map((l) => (
              <option key={l} value={l}>
                {lengthLabel(l)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn primary"
            disabled={busy !== null}
            onClick={() => void makeRingtone(false)}
          >
            {busy === 'ringtone' ? 'Rendering…' : 'Save ringtone'}
          </button>
          {canSetRingtone() && (
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              onClick={() => void makeRingtone(true)}
            >
              Set as ringtone
            </button>
          )}
        </div>
      </div>
      <div className="export-hint" data-testid="ringtone-hint">
        {PLATFORM_HINT[platform] ?? PLATFORM_HINT.web} <RingtoneGuide />
      </div>
    </section>
  );
}
