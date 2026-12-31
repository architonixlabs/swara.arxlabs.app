/** Sending the current tune: the link, the words that go with it, and the one action that sends. */

import { useMemo } from 'react';
import { copyText } from '../io/clipboard.js';
import { useT, type Translate } from '../i18n/index.js';
import { sendLink, sendMode, shareOrigin, whatsAppUrl } from '../platform/index.js';
import {
  selectPartnerSequence,
  selectSequence,
  selectShareTarget,
  useStore,
} from '../state/store.js';
import { tell } from '../components/tell.js';

/** One exclamation, such as "Happy New Year!": the name can go inside it. */
const EXCLAMATION = /^[^.!?।]+!$/u;

/** What a person would write themselves: the wish by name, what this is, and who it is from. */
function wishLine(
  t: Translate,
  { wish, name, duet, from }: { wish: string; name: string; duet: boolean; from: string },
): string {
  const greeting = wish.includes(name)
    ? /[.!?।]$/u.test(wish)
      ? wish
      : `${wish}.`
    : EXCLAMATION.test(wish)
      ? t('send.wishName', { wish: wish.slice(0, -1), name })
      : t('send.wishFor', {
          name,
          wish: /[.!?।\p{Extended_Pictographic}]$/u.test(wish) ? wish : `${wish}.`,
        });
  const line = `${greeting} ${t(duet ? 'send.wishTunes' : 'send.wishTune')}`;
  return from.trim() ? t('send.signed', { line, from: from.trim() }) : line;
}

export interface Send {
  /** The tune's name: one name, or "A × B" for a duet. */
  readonly name: string;
  readonly link: string;
  /** The gift title, or "Hear {name} as a tune". */
  readonly headline: string;
  /** What Swara can say about the tune, for the person to include or leave out. */
  readonly reading: string | null;
  /** The whole message, as it will be sent. */
  readonly line: string;
  readonly mode: ReturnType<typeof sendMode>;
  /** A wa.me address with the message ready, for browsers without a share menu. */
  readonly whatsApp: string;
  readonly send: () => Promise<void>;
  readonly copyLink: () => Promise<void>;
}

export function useSend(): Send {
  const t = useT();
  const text = useStore((s) => s.text);
  const partnerText = useStore((s) => s.partnerText);
  const scale = useStore((s) => s.scale);
  const key = useStore((s) => s.key);
  const occasion = useStore((s) => s.occasion);
  const message = useStore((s) => s.message);
  const from = useStore((s) => s.from);
  const tellReading = useStore((s) => s.tellReading);
  const target = useStore(selectShareTarget);
  const showToast = useStore((s) => s.showToast);

  const reading = useMemo(
    () => {
      const s = useStore.getState();
      return tell(t, selectSequence(s), selectPartnerSequence(s))?.line ?? null;
    },
    // The notes depend only on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, text, partnerText, scale, key],
  );

  const name = partnerText.trim() ? `${text.trim()} × ${partnerText.trim()}` : text.trim();
  const link = `${shareOrigin()}${target}`;
  const headline = occasion
    ? t(`occasionTitle.${occasion}`, { name })
    : t('landing.shared', { name });
  const line = occasion
    ? wishLine(t, { wish: message.trim() || headline, name, duet: partnerText.trim() !== '', from })
    : tellReading && reading
      ? reading
      : headline;
  const mode = sendMode();

  const copyLink = async (): Promise<void> => {
    showToast((await copyText(link)) ? t('share.copied') : t('share.copyFailed'));
  };
  const send = async (): Promise<void> => {
    if (mode === 'copy') return copyLink();
    try {
      await sendLink(line, link);
    } catch {
      showToast(t('send.failed'));
    }
  };

  return {
    name,
    link,
    headline,
    reading,
    line,
    mode,
    whatsApp: whatsAppUrl(line, link),
    send,
    copyLink,
  };
}
