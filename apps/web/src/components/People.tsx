/** My people: birthdays and anniversaries kept on this device, and the ones coming up. */

import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { daysInMonth, MAX_FROM_LENGTH, normalizeFrom } from '@swara/core';
import { useT, type Translate } from '../i18n/index.js';
import type { PeopleBook } from '../hooks/usePeople.js';
import {
  personKey,
  SOON_DAYS,
  type Person,
  type PersonDay,
  type UpcomingPerson,
} from '../state/people.js';
import { useStore } from '../state/store.js';
import { Disclosure } from './Disclosure.js';
import { Icon } from './Icon.js';

function when(t: Translate, p: UpcomingPerson): string {
  const { name, kind, inDays } = p;
  if (inDays === 0) return t(`people.${kind}.today`, { name });
  if (inDays === 1) return t(`people.${kind}.tomorrow`, { name });
  return t(`people.${kind}.days`, { name, n: inDays });
}

interface WishProps {
  book: PeopleBook;
  onWish: (person: Person) => void;
}

/** The next date within a week, at the top of the page, with its wish one press away. */
export function PeopleSoon({ book, onWish }: WishProps): React.JSX.Element | null {
  const t = useT();
  const soon = book.people.filter((p) => p.inDays <= SOON_DAYS).slice(0, 2);
  if (soon.length === 0) return null;
  return (
    <section className="soon" aria-label={t('people.soon')}>
      {soon.map((p) => (
        <div key={personKey(p)} className="soon-row">
          <p>
            <strong>{when(t, p)}</strong> {t('people.ready')}
          </p>
          <button type="button" className="btn" onClick={() => onWish(p)}>
            {t('people.wish', { name: p.name })}
          </button>
        </div>
      ))}
    </section>
  );
}

export function People({ book, onWish }: WishProps): React.JSX.Element {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const showToast = useStore((s) => s.showToast);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PersonDay>('birthday');
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [need, setNeed] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dates = useMemo(() => {
    // 2000 was a leap year, so 29 February can be written too.
    const long = new Intl.DateTimeFormat(`${lang}-IN`, { month: 'long' });
    const short = new Intl.DateTimeFormat(`${lang}-IN`, { day: 'numeric', month: 'long' });
    return {
      months: Array.from({ length: 12 }, (_, i) => long.format(new Date(2000, i, 1))),
      say: (p: Person): string => short.format(new Date(2000, p.month - 1, p.day)),
    };
  }, [lang]);

  const add = (): void => {
    const who = normalizeFrom(name);
    if (!who) {
      setNeed(true);
      nameRef.current?.focus();
      return;
    }
    if (book.add({ name: who, kind, month, day })) {
      showToast(t('people.added', { name: who }));
      setName('');
      nameRef.current?.focus();
    } else showToast(t('people.failed'));
  };
  const remove = (person: Person, index: number): void => {
    flushSync(() => book.remove(person));
    showToast(t('people.removed', { name: person.name }));
    const rest = listRef.current?.querySelectorAll<HTMLButtonElement>('.person-remove');
    (rest?.[Math.min(index, rest.length - 1)] ?? nameRef.current)?.focus();
  };

  return (
    <Disclosure className="people" id="my-people" title={t('people.title')} icon="gift">
      <p className="hint">{t(book.people.length ? 'people.note' : 'people.empty')}</p>
      {book.people.length > 0 && (
        <ul ref={listRef}>
          {book.people.map((p, i) => (
            <li key={personKey(p)}>
              <span className="my-tune-copy">
                <span className="my-tune-name">{p.name}</span>
                <span className="hint">
                  {t(`occasion.${p.kind}`)}, {dates.say(p)}
                </span>
              </span>
              <button type="button" className="btn" onClick={() => onWish(p)}>
                {t('people.wish', { name: p.name })}
              </button>
              <button
                type="button"
                className="btn icon-btn person-remove"
                aria-label={t('mine.removeAria', { name: p.name })}
                onClick={() => remove(p, i)}
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="person-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="field is-wide">
          <label htmlFor="person-name">{t('people.name')}</label>
          <input
            ref={nameRef}
            id="person-name"
            type="text"
            className="text-input"
            placeholder={t('reply.placeholder')}
            value={name}
            maxLength={MAX_FROM_LENGTH}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={need || undefined}
            aria-describedby={need ? 'person-need' : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setNeed(false);
            }}
          />
          {need && (
            <p id="person-need" className="need-text" role="alert">
              {t('reply.need')}
            </p>
          )}
        </div>
        <div className="field is-wide">
          <label htmlFor="person-kind">{t('people.kind')}</label>
          <select
            id="person-kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as PersonDay)}
          >
            <option value="birthday">{t('occasion.birthday')}</option>
            <option value="anniversary">{t('occasion.anniversary')}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="person-day">{t('people.day')}</label>
          <select id="person-day" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {Array.from({ length: daysInMonth(month) }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="person-month">{t('people.month')}</label>
          <select
            id="person-month"
            value={month}
            onChange={(e) => {
              const next = Number(e.target.value);
              setMonth(next);
              setDay((d) => Math.min(d, daysInMonth(next)));
            }}
          >
            {dates.months.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn is-wide">
          <Icon name="plus" />
          {t('people.add')}
        </button>
      </form>
    </Disclosure>
  );
}
