/** A small Play/Stop bar for when the main Play button has scrolled away. */

import { useLayoutEffect, useRef } from 'react';
import { useT } from '../i18n/index.js';
import { Icon } from './Icon.js';

interface MiniBarProps {
  name: string;
  playing: boolean;
  onToggle: () => void;
  /** The bar is going away while it has keyboard focus. */
  onLostFocus: () => void;
}

export function MiniBar({ name, playing, onToggle, onLostFocus }: MiniBarProps): React.JSX.Element {
  const t = useT();
  const barRef = useRef<HTMLDivElement>(null);
  const lostFocusRef = useRef(onLostFocus);
  useLayoutEffect(() => {
    lostFocusRef.current = onLostFocus;
  });

  useLayoutEffect(() => {
    const bar = barRef.current;
    // Never cover the control someone is using.
    const focused = document.activeElement;
    if (bar && focused && focused !== document.body && !bar.contains(focused)) {
      const { top, bottom } = focused.getBoundingClientRect();
      const limit = bar.getBoundingClientRect().top - 12;
      if (top < window.innerHeight && bottom > limit) window.scrollBy(0, bottom - limit);
    }
    return () => {
      if (bar?.contains(document.activeElement)) lostFocusRef.current();
    };
  }, []);

  return (
    <div ref={barRef} className="mini-bar" role="region" aria-label={t('bar.region')}>
      <span className="mini-bar-name">{name}</span>
      <button
        type="button"
        className={`btn play${playing ? ' is-playing' : ''}`}
        aria-label={t(playing ? 'compare.stopOne' : 'compare.listen', { name })}
        onClick={onToggle}
      >
        <Icon name={playing ? 'stop' : 'play'} size={18} />
        {t(playing ? 'play.stop' : 'play.play')}
      </button>
    </div>
  );
}
