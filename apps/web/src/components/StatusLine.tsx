/**
 * The page's one status line. It stays mounted so screen readers reliably notice changes; toasts
 * are also shown on screen, announcements ("Playing Priya") are only spoken.
 */

import { useEffect } from 'react';
import { useStore } from '../state/store.js';

const TOAST_MS = 4000;

export function StatusLine(): React.JSX.Element {
  const toast = useStore((s) => s.toast);
  const announcement = useStore((s) => s.announcement);
  const showToast = useStore((s) => s.showToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => showToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, showToast]);

  return (
    <div className={toast ? 'toast' : 'visually-hidden'} role="status" aria-live="polite">
      {toast ?? announcement}
    </div>
  );
}
