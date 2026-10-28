/**
 * Ringtone guide — a platform-aware, accessible modal explaining how to turn the saved MP3 into
 * a phone ringtone. iOS gets the GarageBand flow (Apple forbids programmatic ringtones), Android
 * the in-app default assignment, web/desktop the OS-settings path.
 */

import { useEffect, useRef, useState } from 'react';
import { getPlatform } from '../platform/index.js';
import { useT } from '../i18n/index.js';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export function RingtoneGuide(): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openedRef = useRef(false);
  const t = useT();
  const platform = getPlatform();
  const guide = {
    title: t(`guide.${platform}.title`),
    steps: t(`guide.${platform}.steps`).split('|'),
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      openedRef.current = true;
      closeRef.current?.focus();
      return;
    }

    if (dialog.open) dialog.close();
    if (openedRef.current) {
      openedRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  return (
    <>
      <button ref={triggerRef} type="button" className="btn link-btn" onClick={() => setOpen(true)}>
        {t('guide.button')}
      </button>
      <dialog
        ref={dialogRef}
        className="modal-backdrop"
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby="guide-title"
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return;
          const dialog = dialogRef.current;
          if (!dialog) return;
          const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
          const first = focusable[0];
          const last = focusable.at(-1);

          if (!first || !last) {
            e.preventDefault();
            dialog.focus();
          } else if (
            e.shiftKey &&
            (document.activeElement === first || !dialog.contains(document.activeElement))
          ) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="modal">
          <h2 id="guide-title">{guide.title}</h2>
          <ol className="guide-steps">
            {guide.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <button
            ref={closeRef}
            type="button"
            className="btn primary"
            onClick={() => setOpen(false)}
          >
            {t('guide.close')}
          </button>
        </div>
      </dialog>
    </>
  );
}
