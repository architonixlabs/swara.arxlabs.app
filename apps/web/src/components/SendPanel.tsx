/**
 * Send it — everything that takes the tune somewhere else, in one place: a wish for a special day,
 * one big Send, the four things people save most, and the rest under "More ways to save".
 */

import { useState } from 'react';
import {
  buildPortrait,
  encodeMidi,
  encodeTunePath,
  MAX_GIFT_MESSAGE_LENGTH,
  OCCASIONS,
  type Score,
  type Sequence,
} from '@swara/core';
import {
  selectPartnerSequence,
  selectScore,
  selectSequence,
  selectShareState,
  selectShareTarget,
  useStore,
  type RingtoneLength,
  type SwaraState,
} from '../state/store.js';
import { exportMp3, exportRingtone, exportWav } from '../audio/offlineRender.js';
import { copyText } from '../io/clipboard.js';
import { fileStem, type ExportFormat } from '../io/download.js';
import { printImage } from '../io/print.js';
import { useT, type MessageKey } from '../i18n/index.js';
import {
  canSetRingtone,
  getPlatform,
  saveAudio,
  sendLink,
  sendMode,
  setAsRingtone,
  shareOrigin,
  whatsAppUrl,
} from '../platform/index.js';
import { recordFlowerVideo, recordTuneVideo, videoFormat } from '../video/recordVideo.js';
import { renderKeepsake } from '../viz/keepsake.js';
import { flowerPalette, renderPortraitGif, renderPortraitPng } from '../viz/portrait.js';
import { renderShareCard } from '../viz/shareCard.js';
import { Disclosure } from './Disclosure.js';
import { Icon, type IconName } from './Icon.js';
import { RingtoneGuide } from './RingtoneGuide.js';
import { outcomeMessage } from './saveOutcome.js';

const RINGTONE_LENGTHS: readonly RingtoneLength[] = [5, 15, 25, 30];

type Job =
  | 'video'
  | 'ringtone'
  | 'gif'
  | 'png'
  | 'noteVideo'
  | 'card'
  | 'keepsake'
  | 'print'
  | 'mp3'
  | 'wav'
  | 'mid';

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const displayName = (s: SwaraState): string =>
  s.partnerText.trim() ? `${s.text.trim()} × ${s.partnerText.trim()}` : s.text.trim();

function GiftRow({ name, startOpen }: { name: string; startOpen: boolean }): React.JSX.Element {
  const occasion = useStore((s) => s.occasion);
  const message = useStore((s) => s.message);
  const setOccasion = useStore((s) => s.setOccasion);
  const setMessage = useStore((s) => s.setMessage);
  const canUndo = useStore((s) => s.undo?.kind === 'sound');
  const undoLast = useStore((s) => s.undoLast);
  const t = useT();
  const title = occasion && name ? t(`occasionTitle.${occasion}`, { name }) : t('gift.summary');

  return (
    <Disclosure className="gift" level={3} icon="gift" title={title} defaultOpen={startOpen}>
      <div className="chips" role="group" aria-label={t('gift.occasion')}>
        {OCCASIONS.map((o) => {
          const selected = o.id === occasion;
          return (
            <button
              key={o.id}
              type="button"
              className="chip"
              aria-pressed={selected}
              onClick={() => setOccasion(selected ? null : o.id)}
            >
              <span aria-hidden="true">{o.emoji}</span> {t(`occasion.${o.id}`)}
              {selected && <Icon name="check" size={16} />}
            </button>
          );
        })}
      </div>
      {canUndo && (
        <button type="button" className="quiet-btn" onClick={undoLast}>
          <Icon name="undo" size={16} />
          {t('gift.undoSound')}
        </button>
      )}
      <div className="field">
        <label htmlFor="gift-message">{t('gift.message')}</label>
        <input
          id="gift-message"
          type="text"
          className="text-input"
          placeholder={t('gift.placeholder')}
          value={message}
          maxLength={MAX_GIFT_MESSAGE_LENGTH}
          autoComplete="off"
          aria-describedby="gift-hint"
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <p id="gift-hint" className="hint">
        {t('gift.hint')}
      </p>
    </Disclosure>
  );
}

export function SendPanel({ sequence }: { sequence: Sequence }): React.JSX.Element {
  const state = useStore();
  const { showToast, ringtoneLength } = state;
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState(0);
  const t = useT();
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');
  // The "birthday" app shortcut arrives with an occasion and no words yet: show the wish at once.
  const [startOpen] = useState(() => state.occasion !== null && !hasNotes);

  const name = displayName(state);
  const target = selectShareTarget(state);
  const link = `${shareOrigin()}${target}`;
  const line = state.occasion
    ? t(`occasionTitle.${state.occasion}`, { name })
    : t('landing.shared', { name });
  const mode = sendMode();
  const saved = state.library.some((entry) => entry.path === target);
  const platform = getPlatform();
  const canRecord = videoFormat() !== null;
  const pct = Math.round(progress * 100);
  const stem = fileStem(state.text);

  /** One save at a time. The buttons stay focusable, so keyboard users keep their place. */
  const run = async (kind: Job, work: () => Promise<string | null>): Promise<void> => {
    if (job) return;
    setJob(kind);
    setProgress(0);
    try {
      const message = await work();
      if (message) showToast(message);
    } catch (err) {
      const failed: Partial<Record<Job, MessageKey>> = {
        noteVideo: 'export.videoFailed',
        video: 'export.videoFailed',
        card: 'share.cardFailed',
        keepsake: 'export.keepsakeFailed',
        print: 'export.keepsakeFailed',
        gif: 'portrait.failed',
        png: 'portrait.failed',
      };
      showToast(t(failed[kind] ?? 'export.failed', { error: errorText(err) }));
    } finally {
      setJob(null);
    }
  };

  const save = async (
    bytes: Uint8Array,
    filename: string,
    format: ExportFormat,
    label: string,
  ): Promise<string> => {
    const { where } = await saveAudio(bytes, filename, format, name);
    return outcomeMessage(t, where, label);
  };

  const now = (): SwaraState => useStore.getState();
  const flower = (): [ReturnType<typeof buildPortrait>, ReturnType<typeof flowerPalette>] => {
    const s = now();
    return [
      buildPortrait(selectScore(s), selectSequence(s), selectPartnerSequence(s)),
      flowerPalette(s.scale, s.instrument),
    ];
  };
  const videoWords = (): { headline: string; name: string; message: string | undefined } => ({
    headline: state.occasion ? line : t('media.tagline'),
    name,
    message: state.message.trim() || undefined,
  });

  const saveVideo = (): Promise<void> =>
    run('video', async () => {
      const [portrait, palette] = flower();
      const { bytes, format } = await recordFlowerVideo(
        selectScore(now()),
        portrait,
        palette,
        videoWords(),
        setProgress,
      );
      return save(bytes, `${stem}-flower.${format.ext}`, format.ext, t('export.label.video'));
    });

  const saveNoteVideo = (): Promise<void> =>
    run('noteVideo', async () => {
      const s = now();
      const { bytes, format } = await recordTuneVideo(
        selectScore(s),
        selectSequence(s),
        selectPartnerSequence(s),
        videoWords(),
        setProgress,
      );
      return save(bytes, `${stem}.${format.ext}`, format.ext, t('export.label.noteVideo'));
    });

  const savePicture = (kind: 'gif' | 'png'): Promise<void> =>
    run(kind, async () => {
      const [portrait, palette] = flower();
      const bytes =
        kind === 'gif'
          ? await renderPortraitGif(portrait, palette, name, setProgress)
          : await renderPortraitPng(portrait, palette, name);
      return save(bytes, `${stem}-flower.${kind}`, kind, t(`portrait.label.${kind}`));
    });

  const saveCard = (): Promise<void> =>
    run('card', async () => {
      const bytes = await renderShareCard(sequence, selectPartnerSequence(now()));
      const { where } = await saveAudio(bytes, `${stem}-swara.png`, 'png', name);
      if (where === 'shared') return t('share.cardShared');
      return where === 'cancelled' ? t('share.cardCancelled') : t('share.cardDownloaded');
    });

  const saveSound = (
    kind: 'mp3' | 'wav' | 'mid',
    encode: (score: Score) => Promise<Uint8Array> | Uint8Array,
  ): Promise<void> =>
    run(kind, async () =>
      save(
        await encode(selectScore(now())),
        `${stem}.${kind}`,
        kind,
        kind === 'mid' ? 'MIDI' : kind.toUpperCase(),
      ),
    );

  const keepsake = (print: boolean): Promise<void> =>
    run(print ? 'print' : 'keepsake', async () => {
      const s = now();
      const bytes = await renderKeepsake({
        lead: selectSequence(s),
        headline: s.occasion ? line : t('media.songOf'),
        name,
        message: s.message.trim() || undefined,
        details: t('media.details', {
          mood: t(`mood.${s.scale}`),
          key: s.key,
          instrument: t(`instrument.${s.instrument}`),
          bpm: s.tempo,
        }),
        url: `${shareOrigin()}${encodeTunePath(selectShareState(s))}`,
      });
      if (!print) return save(bytes, `${stem}-keepsake.png`, 'png', t('export.label.keepsake'));
      await printImage(bytes, t('media.keepsakeAlt', { name }));
      return null;
    });

  const ringtone = (setDefault: boolean): Promise<void> =>
    run('ringtone', async () => {
      const bytes = await exportRingtone(selectScore(now()), ringtoneLength);
      const filename = `${stem}-${ringtoneLength === 5 ? 'alert' : 'ringtone'}.mp3`;
      if (setDefault && (await setAsRingtone(bytes, filename))) return t('export.ringtoneSet');
      const { where } = await saveAudio(
        bytes,
        filename,
        'mp3',
        t('export.ringtoneShare', { name }),
      );
      const outcome = outcomeMessage(t, where, t('export.label.ringtone'));
      if (!setDefault) return outcome;
      return where === 'cancelled'
        ? t('export.ringtoneCancelled')
        : t('export.ringtoneFallback', { outcome: outcome.toLowerCase() });
    });

  const copyLink = async (): Promise<void> => {
    showToast((await copyText(link)) ? t('share.copied') : t('share.copyFailed'));
  };
  const copyEmbed = async (): Promise<void> => {
    const title = `Swara: ${name}`.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const html =
      `<iframe src="${shareOrigin()}/embed${target}" title="${title}" ` +
      `width="100%" height="440" style="border:0;border-radius:16px" loading="lazy"></iframe>`;
    showToast((await copyText(html)) ? t('share.embedCopied') : t('share.embedFailed'));
  };
  const send = async (): Promise<void> => {
    if (mode === 'copy') return copyLink();
    try {
      await sendLink(line, link);
    } catch {
      showToast(t('send.failed'));
    }
  };

  const jobButton = (
    kind: Job,
    label: string,
    onClick: () => Promise<void>,
    busyLabel: string,
    icon?: IconName,
    aria?: string,
  ): React.JSX.Element => (
    <button
      type="button"
      className="btn"
      aria-disabled={job !== null}
      aria-label={job === kind ? undefined : aria}
      onClick={() => void onClick()}
    >
      {icon && <Icon name={icon} />}
      {job === kind ? busyLabel : label}
    </button>
  );
  const recording = t('export.recording', { pct });
  const drawing = t('export.drawing');
  const rendering = t('export.rendering');

  return (
    <section className="card send" aria-labelledby="send-title">
      <h2 id="send-title" className="visually-hidden">
        {t('send.title')}
      </h2>
      <GiftRow name={name} startOpen={startOpen} />
      {hasNotes && (
        <>
          {mode === 'whatsapp' ? (
            <a
              className="btn send-btn"
              href={whatsAppUrl(line, link)}
              target="_blank"
              rel="noopener noreferrer"
              aria-describedby="send-hint"
            >
              <Icon name="send" size={22} />
              {t('send.whatsapp')}
            </a>
          ) : (
            <button
              type="button"
              className="btn send-btn"
              aria-describedby="send-hint"
              onClick={() => void send()}
            >
              <Icon name="send" size={22} />
              {t(mode === 'copy' ? 'send.copyMode' : 'send.sheet')}
            </button>
          )}
          <p id="send-hint" className="hint">
            {t(
              mode === 'whatsapp'
                ? 'send.hintWhatsapp'
                : mode === 'copy'
                  ? 'send.hintCopy'
                  : 'send.hintSheet',
            )}{' '}
            {t('share.privacy')}
          </p>
          <div className="send-grid">
            <button type="button" className="btn" onClick={() => void copyLink()}>
              <Icon name="link" />
              {t('share.copy')}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={saved}
              onClick={() => {
                showToast(t(state.saveCurrent() ? 'send.keptToast' : 'send.keepFailed'));
              }}
            >
              <Icon name={saved ? 'check' : 'heart'} />
              {saved ? t('send.kept') : t('send.keep')}
            </button>
            {canRecord && jobButton('video', t('export.flowerVideo'), saveVideo, recording, 'film')}
            {jobButton(
              'ringtone',
              t('export.ringtoneShort'),
              () => ringtone(false),
              rendering,
              'bell',
              t('export.saveRingtone'),
            )}
          </div>
          <div className="ringtone-group">
            <label htmlFor="ringlen">{t('export.ringtoneLength')}</label>
            <select
              id="ringlen"
              value={ringtoneLength}
              onChange={(e) => state.setRingtoneLength(Number(e.target.value) as RingtoneLength)}
            >
              {RINGTONE_LENGTHS.map((l) => (
                <option key={l} value={l}>
                  {l === 5 ? t('export.alert') : t('export.seconds', { n: l })}
                </option>
              ))}
            </select>
            <RingtoneGuide />
            {canSetRingtone() &&
              jobButton(
                'ringtone',
                t('export.setRingtone'),
                () => ringtone(true),
                rendering,
                'bell',
              )}
          </div>
          <Disclosure className="more" level={3} title={t('send.more')}>
            <div className="more-group">
              <h4>{t('more.pictures')}</h4>
              <p className="hint">{t('more.picturesBody')}</p>
              <div className="button-row">
                {jobButton(
                  'gif',
                  t('portrait.gif'),
                  () => savePicture('gif'),
                  t('portrait.making', { pct }),
                )}
                {jobButton('png', t('portrait.png'), () => savePicture('png'), drawing)}
                {canRecord && jobButton('noteVideo', t('export.video'), saveNoteVideo, recording)}
                {jobButton('card', t('share.card'), saveCard, t('share.rendering'))}
              </div>
            </div>
            <div className="more-group">
              <h4>{t('more.print')}</h4>
              <p className="hint">{t('more.printBody')}</p>
              <div className="button-row">
                {jobButton('keepsake', t('export.keepsake'), () => keepsake(false), drawing)}
                {platform === 'web' &&
                  jobButton('print', t('export.print'), () => keepsake(true), drawing)}
              </div>
            </div>
            <div className="more-group">
              <h4>{t('more.audio')}</h4>
              <p className="hint">{t('more.audioBody')}</p>
              <div className="button-row">
                {jobButton('mp3', t('export.mp3'), () => saveSound('mp3', exportMp3), rendering)}
                {jobButton('wav', t('export.wav'), () => saveSound('wav', exportWav), rendering)}
                {jobButton(
                  'mid',
                  t('export.midi'),
                  () => saveSound('mid', (score) => encodeMidi(score, state.text.trim())),
                  t('export.writing'),
                )}
              </div>
            </div>
            <div className="more-group">
              <h4>{t('more.embed')}</h4>
              <p className="hint">{t('more.embedBody')}</p>
              <div className="button-row">
                <button type="button" className="btn" onClick={() => void copyEmbed()}>
                  {t('share.embed')}
                </button>
              </div>
            </div>
          </Disclosure>
        </>
      )}
    </section>
  );
}
