/**
 * Send it — everything that takes the tune somewhere else, in one place: the words of a wish,
 * one big Send, the four things people save most, and the rest under "More ways to save".
 */

import { useRef, useState } from 'react';
import {
  buildPortrait,
  encodeMidi,
  MAX_FROM_LENGTH,
  MAX_GIFT_MESSAGE_LENGTH,
  sceneFor,
  type GreetingCard,
  type OccasionId,
  type Score,
  type Sequence,
} from '@swara/core';
import {
  selectPartnerSequence,
  selectScore,
  selectSequence,
  selectTunePath,
  useStore,
  type RingtoneLength,
  type SwaraState,
} from '../state/store.js';
import { exportMp3, exportRingtone, exportWav } from '../audio/offlineRender.js';
import { copyText } from '../io/clipboard.js';
import { useSend } from '../hooks/useSend.js';
import { fileStem, type ExportFormat } from '../io/download.js';
import { printImage } from '../io/print.js';
import { useT, type MessageKey } from '../i18n/index.js';
import {
  canSendFiles,
  canSetRingtone,
  getPlatform,
  saveAudio,
  setAsRingtone,
  shareOrigin,
} from '../platform/index.js';
import { canRecordVoice } from '../audio/voice.js';
import type { DepthStage } from '../viz/depth/DepthStage.js';
import { loadDepth } from '../viz/depth/index.js';
import { recordGreetingVideo, recordTuneVideo, videoFormat } from '../video/recordVideo.js';
import { renderKeepsake } from '../viz/keepsake.js';
import {
  flowerPalette,
  renderGreetingPng,
  renderPortraitGif,
  renderPortraitPng,
} from '../viz/portrait.js';
import { renderShareCard } from '../viz/shareCard.js';
import { Disclosure } from './Disclosure.js';
import { Icon, type IconName } from './Icon.js';
import { RingtoneGuide } from './RingtoneGuide.js';
import { outcomeMessage } from './saveOutcome.js';
import { VoiceRow } from './VoiceRow.js';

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

/** The words of a wish: what it says and who it is from. */
function WishFields({ occasion }: { occasion: OccasionId }): React.JSX.Element {
  const message = useStore((s) => s.message);
  const setMessage = useStore((s) => s.setMessage);
  const t = useT();
  const wishRef = useRef<HTMLInputElement>(null);
  const wish = t(`wish.${occasion}`);
  return (
    <>
      <div className="wish-fields">
        <div className="field">
          <label htmlFor="gift-message">{t('gift.message')}</label>
          <input
            ref={wishRef}
            id="gift-message"
            type="text"
            className="text-input"
            placeholder={t('gift.placeholder')}
            value={message}
            maxLength={MAX_GIFT_MESSAGE_LENGTH}
            autoComplete="off"
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <FromField />
      </div>
      {message.trim() !== wish && (
        <button
          type="button"
          className="chip use-wish"
          onClick={() => {
            // The button goes once the wish is in the box, so focus moves there with it.
            setMessage(wish);
            wishRef.current?.focus();
          }}
        >
          <Icon name="plus" size={16} />
          {t('gift.useWish', { wish })}
        </button>
      )}
    </>
  );
}

function FromField(): React.JSX.Element {
  const from = useStore((s) => s.from);
  const setFrom = useStore((s) => s.setFrom);
  const t = useT();
  return (
    <div className="field from-field">
      <label htmlFor="from-name">{t('from.label')}</label>
      <input
        id="from-name"
        type="text"
        className="text-input"
        placeholder={t('from.placeholder')}
        value={from}
        maxLength={MAX_FROM_LENGTH}
        autoComplete="given-name"
        onChange={(e) => setFrom(e.target.value)}
      />
    </div>
  );
}

interface SendPanelProps {
  sequence: Sequence;
  /** Clear the name and wish the next person the same. */
  onAnother: () => void;
  /** The microphone is about to open: stop the music. */
  onRecord: () => void;
}

export function SendPanel({ sequence, onAnother, onRecord }: SendPanelProps): React.JSX.Element {
  const state = useStore();
  const { showToast, ringtoneLength } = state;
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState(0);
  const t = useT();
  const hasNotes = sequence.steps.some((s) => s.kind === 'note');
  const { occasion } = state;
  const wishing = occasion !== null;

  const name = displayName(state);
  const { link, headline, reading, line, mode, whatsApp, send, copyLink } = useSend();
  const saved = state.library.some((entry) => entry.path === selectTunePath(state));
  const sendsFiles = canSendFiles();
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
    headline: state.occasion ? headline : t('media.tagline'),
    name,
    message: state.message.trim() || undefined,
  });

  const card = (): GreetingCard => {
    const [portrait, palette] = flower();
    const s = now();
    const from = s.from.trim();
    return {
      scene: sceneFor(s.occasion, s.scale, s.instrument),
      portrait,
      palette,
      title: s.message.trim() || (s.occasion ? headline : t('media.tagline')),
      name,
      from: from ? t('landing.from', { name: from }) : undefined,
      footer: 'swara.arxlabs.app',
    };
  };
  // Sent as a file, a video or picture still carries the way back: the message holds the link.
  const fileText = (): string => (sendsFiles ? t('send.videoText', { line, link }) : name);

  // What is saved looks like what is on the page, in depth or flat.
  const depthNow = (): Promise<DepthStage | null> =>
    now().depth ? loadDepth() : Promise.resolve(null);

  const saveVideo = (): Promise<void> =>
    run('video', async () => {
      const s = now();
      const { bytes, format } = await recordGreetingVideo(
        selectScore(s),
        card(),
        s.voice,
        setProgress,
        await depthNow(),
      );
      const { where } = await saveAudio(
        bytes,
        `${stem}-flower.${format.ext}`,
        format.ext,
        fileText(),
      );
      return outcomeMessage(t, where, t('export.label.video'));
    });

  const saveWishPicture = (): Promise<void> =>
    run('png', async () => {
      const bytes = await renderGreetingPng(card(), await depthNow());
      const { where } = await saveAudio(bytes, `${stem}-wish.png`, 'png', fileText());
      return outcomeMessage(t, where, t('portrait.label.png'));
    });

  const saveNoteVideo = (): Promise<void> =>
    run('noteVideo', async () => {
      // This one follows the name's own notes, so it plays the tune without the greeting around it.
      const s = { ...now(), greeting: false };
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
          : await renderPortraitPng(portrait, palette, name, {
              depth: await depthNow(),
              scene: sceneFor(now().occasion, now().scale, now().instrument),
            });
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
        partner: selectPartnerSequence(s),
        headline: s.occasion ? headline : t('media.songOf'),
        name,
        message: s.message.trim() || undefined,
        details: t('media.details', {
          mood: t(`mood.${s.scale}`),
          key: s.key,
          instrument: t(`instrument.${s.instrument}`),
          bpm: s.tempo,
        }),
        url: `${shareOrigin()}${selectTunePath(s)}`,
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

  const copyEmbed = async (): Promise<void> => {
    const title = `Swara: ${name}`.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const html =
      `<iframe src="${shareOrigin()}/embed${selectTunePath(state)}" title="${title}" ` +
      `width="100%" height="440" style="border:0;border-radius:16px" loading="lazy"></iframe>`;
    showToast((await copyText(html)) ? t('share.embedCopied') : t('share.embedFailed'));
  };
  const jobButton = (
    kind: Job,
    label: string,
    onClick: () => Promise<void>,
    busyLabel: string,
    icon?: IconName,
    aria?: string,
    big = false,
  ): React.JSX.Element => (
    <button
      type="button"
      className={big ? 'btn send-btn is-second' : 'btn'}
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

  const ringtoneButton = jobButton(
    'ringtone',
    t('export.ringtoneShort'),
    () => ringtone(false),
    rendering,
    'bell',
    t('export.saveRingtone'),
  );
  const ringtoneOptions = (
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
        jobButton('ringtone', t('export.setRingtone'), () => ringtone(true), rendering, 'bell')}
    </div>
  );

  return (
    <section className="card send" aria-labelledby="send-title">
      <h2 id="send-title" className="visually-hidden">
        {t('send.title')}
      </h2>
      {occasion && <WishFields occasion={occasion} />}
      {hasNotes && (
        <>
          {!wishing && <FromField />}
          <div className="message-preview">
            <p id="message-preview" data-testid="message-preview">
              <span className="hint">{t('send.preview')}</span> “{line}”
            </p>
            {!wishing && state.from.trim() && (
              <p className="hint" data-testid="preview-inside">
                {t('send.previewInside')}
              </p>
            )}
            {reading && !wishing && (
              <div className="toggle">
                <label>
                  <input
                    type="checkbox"
                    aria-describedby="message-preview"
                    checked={state.tellReading}
                    onChange={(e) => state.setTellReading(e.target.checked)}
                  />
                  {t('send.tell')}
                </label>
              </div>
            )}
          </div>
          {mode === 'whatsapp' ? (
            <a
              className="btn send-btn"
              href={whatsApp}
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
          {sendsFiles &&
            canRecord &&
            jobButton('video', t('send.video'), saveVideo, recording, 'film', undefined, true)}
          {wishing && (
            <>
              {sendsFiles &&
                jobButton('png', t('send.picture'), saveWishPicture, drawing, 'picture')}
              <button type="button" className="btn another" onClick={onAnother}>
                <Icon name="plus" />
                {t('send.another')}
              </button>
              {canRecord && canRecordVoice() && <VoiceRow onStart={onRecord} />}
            </>
          )}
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
            {canRecord &&
              !sendsFiles &&
              jobButton('video', t('export.flowerVideo'), saveVideo, recording, 'film')}
            {!sendsFiles &&
              wishing &&
              jobButton('png', t('portrait.png'), saveWishPicture, drawing, 'picture')}
            {!wishing && ringtoneButton}
          </div>
          {!wishing && ringtoneOptions}
          <Disclosure className="more" level={3} title={t('send.more')}>
            {wishing && (
              <div className="more-group">
                <h4>{t('export.ringtoneShort')}</h4>
                <div className="button-row">{ringtoneButton}</div>
                {ringtoneOptions}
              </div>
            )}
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
                {!wishing && jobButton('png', t('portrait.png'), () => savePicture('png'), drawing)}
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
