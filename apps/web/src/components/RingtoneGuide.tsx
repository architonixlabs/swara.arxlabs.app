/**
 * Ringtone guide — a platform-aware, accessible modal explaining how to turn the saved MP3 into
 * a phone ringtone. iOS gets the GarageBand flow (Apple forbids programmatic ringtones), Android
 * the in-app default assignment, web/desktop the OS-settings path.
 */

import { useEffect, useRef, useState } from 'react';
import { getPlatform, type Platform } from '../platform/index.js';

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  ios: {
    title: 'Set as ringtone on iPhone (GarageBand)',
    steps: [
      'Tap “Save ringtone” above and save the MP3 to Files.',
      'Open GarageBand → create a new Audio Recorder project.',
      'Tap the Loop browser, go to Files, and import the saved MP3.',
      'Drag it to the start of the track, then tap the down-arrow → My Songs.',
      'Long-press the song → Share → Ringtone, name it, and Export.',
      'Settings → Sounds & Haptics → Ringtone → pick your new tone.',
    ],
  },
  android: {
    title: 'Set as ringtone on Android',
    steps: [
      'Tap “Set as ringtone” above and allow the permission when asked.',
      'Swara saves the MP3 to your Ringtones and sets it as the default.',
      'Or: Settings → Sound → Ringtone → pick the saved Swara tone.',
    ],
  },
  tauri: {
    title: 'Set as ringtone (Windows / desktop)',
    steps: [
      'Tap “Save ringtone” above and choose where to save the MP3.',
      'Transfer the file to your phone, then set it as a ringtone in the phone’s settings.',
    ],
  },
  web: {
    title: 'Set as ringtone',
    steps: [
      'Tap “Save ringtone” above to save or share the MP3.',
      'Transfer it to your phone (AirDrop, USB, cloud, email).',
      'iPhone: import into GarageBand → Share → Ringtone. Android: Settings → Sound → Ringtone.',
    ],
  },
};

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
  const guide = STEPS[getPlatform()];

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
        Ringtone guide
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
            Got it
          </button>
        </div>
      </dialog>
    </>
  );
}
