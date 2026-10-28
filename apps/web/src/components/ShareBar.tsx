/** Copy-link + Share-card controls. The link is the playable seed; the card is the visual hook. */

import { useState } from 'react';
import { encodeTunePath } from '@swara/core';
import {
  useStore,
  selectSequence,
  selectPartnerSequence,
  selectShareState,
  selectShareTarget,
} from '../state/store.js';
import { renderShareCard } from '../viz/shareCard.js';
import { shareOrDownload, fileStem } from '../io/download.js';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function ShareBar(): React.JSX.Element {
  const showToast = useStore((s) => s.showToast);
  const hasPartner = useStore((s) => Boolean(s.partnerText.trim()));
  const [busy, setBusy] = useState(false);

  const onCopy = async (): Promise<void> => {
    const target = selectShareTarget(useStore.getState());
    const path = target.startsWith('?') ? `/${target}` : target;
    const ok = await copyText(`${window.location.origin}${path}`);
    showToast(ok ? 'Link copied — share to reproduce this tune' : 'Copy failed — select the URL');
  };

  const onEmbed = async (): Promise<void> => {
    const state = useStore.getState();
    const target = encodeTunePath(selectShareState(state));
    const name = state.partnerText.trim() ? `${state.text} × ${state.partnerText}` : state.text;
    const title = `Swara: ${name}`.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const html =
      `<iframe src="${window.location.origin}/embed${target}" title="${title}" ` +
      `width="100%" height="380" style="border:0;border-radius:16px" loading="lazy"></iframe>`;
    const ok = await copyText(html);
    showToast(ok ? 'Embed code copied — paste it into your page' : 'Copy failed');
  };

  const onCard = async (): Promise<void> => {
    const state = useStore.getState();
    const lead = selectSequence(state);
    if (lead.steps.every((s) => s.kind !== 'note')) {
      showToast('Type a name first, then grab your card! 🎤');
      return;
    }
    setBusy(true);
    try {
      const bytes = await renderShareCard(lead, selectPartnerSequence(state));
      const where = await shareOrDownload(bytes, `${fileStem(state.text)}-swara.png`, 'png');
      showToast(
        where === 'shared'
          ? 'Shared card'
          : where === 'cancelled'
            ? 'Share cancelled'
            : 'Downloaded card',
      );
    } catch (err) {
      showToast(`Card failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="share-bar">
      <button
        type="button"
        className="btn ghost"
        aria-describedby="share-link-privacy"
        onClick={() => void onCopy()}
      >
        🔗 {hasPartner ? 'Copy duet link' : 'Copy melody link'}
      </button>
      <button type="button" className="btn ghost" disabled={busy} onClick={() => void onCard()}>
        {busy ? 'Rendering…' : '🖼 Share card'}
      </button>
      <button type="button" className="btn ghost" onClick={() => void onEmbed()}>
        {'</>'} Copy embed code
      </button>
      <small id="share-link-privacy">Links include the words you typed.</small>
    </div>
  );
}
