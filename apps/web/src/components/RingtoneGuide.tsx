/**
 * Ringtone guide — a platform-aware, accessible modal explaining how to turn the saved MP3 into
 * a phone ringtone. iOS gets the GarageBand flow (Apple forbids programmatic ringtones), Android
 * the in-app intent, web/desktop the OS-settings path.
 */

import { useEffect, useRef, useState } from 'react';
import { getPlatform, type Platform } from '../platform/index.js';

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  ios: {
    title: 'Set as ringtone on iPhone (GarageBand)',
    steps: [
      'Tap “Make ringtone” above and Save the MP3 to Files.',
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
      'Swara saves the MP3 to your Ringtones and opens the picker.',
      'Or: Settings → Sound → Ringtone → pick the saved Swara tone.',
    ],
  },
  tauri: {
    title: 'Set as ringtone (Windows / desktop)',
    steps: [
      'Tap “Make ringtone” above and choose where to save the MP3.',
      'Transfer the file to your phone, then set it as a ringtone in the phone’s settings.',
    ],
  },
  web: {
    title: 'Set as ringtone',
    steps: [
      'Tap “Make ringtone” above to download the MP3.',
      'Transfer it to your phone (AirDrop, USB, cloud, email).',
      'iPhone: import into GarageBand → Share → Ringtone. Android: Settings → Sound → Ringtone.',
    ],
  },
};

export function RingtoneGuide(): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const guide = STEPS[getPlatform()];

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button type="button" className="btn link-btn" onClick={() => setOpen(true)}>
        Ringtone guide
      </button>
      {open && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="guide-title">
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
        </div>
      )}
    </>
  );
}
