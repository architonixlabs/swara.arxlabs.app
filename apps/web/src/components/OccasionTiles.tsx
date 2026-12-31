/** The occasions as small scenes: choosing one starts a wish, with its words ready. */

import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { occasionInSeason, OCCASIONS_SHOWN, occasionsFor, sceneFor } from '@swara/core';
import { useT } from '../i18n/index.js';
import { useStore } from '../state/store.js';
import { chooseOccasion } from '../state/wish.js';
import { Icon } from './Icon.js';
import { SceneThumb } from './SceneThumb.js';

export function OccasionTiles(): React.JSX.Element {
  const occasion = useStore((s) => s.occasion);
  const t = useT();
  const [all, setAll] = useState(false);
  // Today's order: an occasion in season leads. The one chosen always stays in view.
  const { ordered, season } = useMemo(() => {
    const now = new Date();
    const today = [now.getMonth() + 1, now.getDate()] as const;
    return { ordered: occasionsFor(...today), season: occasionInSeason(...today)?.id };
  }, []);
  // Six first, and the chosen one with them. The rest follow "More occasions", so they come next
  // for a keyboard as well as for the eye.
  const first = ordered.filter((o, i) => i < OCCASIONS_SHOWN || o.id === occasion);
  const rest = ordered.filter((o) => !first.includes(o));
  const tilesRef = useRef<HTMLDivElement>(null);

  const tile = (o: (typeof ordered)[number], i: number): React.JSX.Element => {
    const selected = o.id === occasion;
    const label = t(`occasion.${o.id}`);
    const invites = o.id === season && occasion === null;
    return (
      <button
        key={o.id}
        type="button"
        className={`tile${o.id === season ? ' is-season' : ''}`}
        data-occasion={o.id}
        aria-pressed={selected}
        onClick={() => {
          // The chosen tile moves up beside the first six, as a new element. Focus goes with it.
          flushSync(() => chooseOccasion(selected ? null : o.id));
          const tiles = tilesRef.current;
          // Un-chosen while the list is closed, its tile is gone: "More occasions" takes the focus.
          (
            tiles?.querySelector<HTMLElement>(`[data-occasion="${o.id}"]`) ??
            tiles?.querySelector<HTMLElement>('.is-more')
          )?.focus();
        }}
      >
        <SceneThumb scene={sceneFor(o.id, 'major', 'pluck')} friend={i % 2 ? 1 : 0} />
        <span className="tile-label">
          {invites ? t('compose.seasonWish', { occasion: label }) : label}
          {selected && <Icon name="check" size={16} />}
        </span>
      </button>
    );
  };

  return (
    <div
      ref={tilesRef}
      className={`tiles${all ? ' is-open' : ''}`}
      role="group"
      aria-label={t('gift.occasion')}
    >
      {first.map(tile)}
      <button
        type="button"
        className="tile is-more"
        aria-expanded={all}
        onClick={() => setAll(!all)}
      >
        <Icon name="chevron" />
        <span className="tile-label">{t('gift.more')}</span>
      </button>
      {all && rest.map(tile)}
    </div>
  );
}
