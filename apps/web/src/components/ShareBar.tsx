/** Copy-link control — copies the current deep link, with a graceful clipboard fallback. */

import { useStore } from '../state/store.js';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  // Legacy fallback: a temporary textarea + execCommand.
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

  const onCopy = async (): Promise<void> => {
    const ok = await copyText(window.location.href);
    showToast(ok ? 'Link copied — share to reproduce this tune' : 'Copy failed — select the URL');
  };

  return (
    <div className="share-bar">
      <button type="button" className="btn" onClick={() => void onCopy()}>
        Copy link
      </button>
    </div>
  );
}
