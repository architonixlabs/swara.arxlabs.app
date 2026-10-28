/** Note-name line — the melody spelled as Western notes or sargam, lit in sync with playback. */

import { noteLabel, sargamLabel, type NoteStep, type Sequence } from '@swara/core';
import type { Notation } from '../state/store.js';
import { useT } from '../i18n/index.js';

interface NoteNamesProps {
  sequence: Sequence;
  currentStep: number | null;
  notation: Exclude<Notation, 'off'>;
}

/** Label one note in the chosen notation (sargam is relative to the key's Sa). */
function formatNote(midi: number, root: number, notation: Notation): string {
  return notation === 'sargam' ? sargamLabel(midi, root) : noteLabel(midi);
}

export function NoteNames({ sequence, currentStep, notation }: NoteNamesProps): React.JSX.Element {
  const t = useT();
  const notes = sequence.steps
    .map((step, index) => ({ step, index }))
    .filter((n): n is { step: NoteStep; index: number } => n.step.kind === 'note');

  return (
    <p
      className="note-names mono"
      data-testid="note-names"
      aria-label={notation === 'sargam' ? t('notes.aria.sargam') : t('notes.aria.western')}
    >
      {notes.map(({ step, index }) => (
        <span key={index} className={index === currentStep ? 'active' : undefined}>
          {formatNote(step.midi, sequence.root, notation)}
        </span>
      ))}
    </p>
  );
}
