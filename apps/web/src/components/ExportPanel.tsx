/** Export panel — WAV / MP3 / ringtone download (and native share where available). */

import { useState } from 'react';
import { selectScore, useStore, type RingtoneLength } from '../state/store.js';
import { exportWav, exportMp3, exportRingtone } from '../audio/offlineRender.js';
import { shareOrDownload, fileStem } from '../io/download.js';

const RINGTONE_LENGTHS: readonly RingtoneLength[] = [15, 25, 30];

export function ExportPanel(): React.JSX.Element {
  const text = useStore((s) => s.text);
  const ringtoneLength = useStore((s) => s.ringtoneLength);
  const setRingtoneLength = useStore((s) => s.setRingtoneLength);
  const showToast = useStore((s) => s.showToast);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (kind: 'wav' | 'mp3' | 'ringtone'): Promise<void> => {
    const score = selectScore(useStore.getState());
    if (score.events.length === 0) {
      showToast('Type a name or sentence first.');
      return;
    }
    setBusy(kind);
    try {
      const stem = fileStem(text);
      if (kind === 'wav') {
        const bytes = await exportWav(score);
        const where = await shareOrDownload(bytes, `${stem}.wav`, 'wav');
        showToast(where === 'shared' ? 'Shared WAV' : 'Saved WAV');
      } else if (kind === 'mp3') {
        const bytes = await exportMp3(score);
        const where = await shareOrDownload(bytes, `${stem}.mp3`, 'mp3');
        showToast(where === 'shared' ? 'Shared MP3' : 'Saved MP3');
      } else {
        const bytes = await exportRingtone(score, ringtoneLength);
        const where = await shareOrDownload(bytes, `${stem}-ringtone.mp3`, 'mp3');
        showToast(where === 'shared' ? 'Shared ringtone' : 'Saved ringtone');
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
          {busy === 'wav' ? 'Rendering…' : 'Download WAV'}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() => void run('mp3')}
        >
          {busy === 'mp3' ? 'Rendering…' : 'Download MP3'}
        </button>
        <div className="ringtone-group">
          <label htmlFor="ringlen">Ringtone</label>
          <select
            id="ringlen"
            value={ringtoneLength}
            onChange={(e) => setRingtoneLength(Number(e.target.value) as RingtoneLength)}
          >
            {RINGTONE_LENGTHS.map((l) => (
              <option key={l} value={l}>
                {l}s
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn primary"
            disabled={busy !== null}
            onClick={() => void run('ringtone')}
          >
            {busy === 'ringtone' ? 'Rendering…' : 'Make ringtone'}
          </button>
        </div>
      </div>
      <p className="export-hint" data-testid="ringtone-hint">
        Ringtone setting is OS-gated. iOS: save the MP3, import into GarageBand, then Share →
        Ringtone. Android: save, then “Set as ringtone”. Web/Windows: save the file.
      </p>
    </section>
  );
}
