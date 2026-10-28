/** Gift panel — dress a tune for an occasion and add a dedication that travels with the link. */

import { OCCASIONS, MAX_GIFT_MESSAGE_LENGTH } from '@swara/core';
import { useStore } from '../state/store.js';
import { useT } from '../i18n/index.js';

export function GiftPanel(): React.JSX.Element {
  const occasion = useStore((s) => s.occasion);
  const message = useStore((s) => s.message);
  const setOccasion = useStore((s) => s.setOccasion);
  const setMessage = useStore((s) => s.setMessage);
  const t = useT();

  return (
    <details className="gift" open={occasion !== null || message !== '' ? true : undefined}>
      <summary className="btn ghost gift-summary">
        <span aria-hidden="true">🎁</span> <strong>{t('gift.summary')}</strong>{' '}
        <span className="mono gift-summary-copy">{t('gift.summaryCopy')}</span>
      </summary>
      <div className="gift-panel">
        <div className="chips" role="group" aria-label={t('gift.occasion')}>
          {OCCASIONS.map((o) => {
            const selected = o.id === occasion;
            return (
              <button
                key={o.id}
                type="button"
                className={`chip${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() => setOccasion(selected ? null : o.id)}
              >
                <span aria-hidden="true">{o.emoji}</span> <span>{t(`occasion.${o.id}`)}</span>
              </button>
            );
          })}
        </div>
        <label htmlFor="gift-message" className="gift-label">
          {t('gift.message')}
        </label>
        <input
          id="gift-message"
          type="text"
          className="text-input gift-input"
          placeholder={t('gift.placeholder')}
          value={message}
          maxLength={MAX_GIFT_MESSAGE_LENGTH}
          autoComplete="off"
          onChange={(e) => setMessage(e.target.value)}
        />
        <p className="gift-hint">{t('gift.hint')}</p>
      </div>
    </details>
  );
}
