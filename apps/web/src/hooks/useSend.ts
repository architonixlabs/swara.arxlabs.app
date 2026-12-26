/** Sending the current tune: the link, the words that go with it, and the one action that sends. */

import { useMemo } from 'react';
import { copyText } from '../io/clipboard.js';
import { useT } from '../i18n/index.js';
import { sendLink, sendMode, shareOrigin, whatsAppUrl } from '../platform/index.js';
import {
  selectPartnerSequence,
  selectSequence,
  selectShareTarget,
  useStore,
} from '../state/store.js';
import { tell } from '../components/tell.js';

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
  const said = tellReading ? reading : null;
  // A gift keeps its title; otherwise the reading is the more interesting thing to say.
  const line = said ? (occasion ? t('send.join', { a: headline, b: said }) : said) : headline;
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
