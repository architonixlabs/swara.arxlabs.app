/** The saved people, soonest date first, with adding and removing. */

import { useMemo, useState } from 'react';
import {
  byNextDay,
  loadPeople,
  PEOPLE_LIMIT,
  personKey,
  savePeople,
  type Person,
  type UpcomingPerson,
} from '../state/people.js';

export interface PeopleBook {
  readonly people: readonly UpcomingPerson[];
  /** False when the browser would not store it. */
  readonly add: (person: Person) => boolean;
  readonly remove: (person: Person) => void;
}

export function usePeople(): PeopleBook {
  const [saved, setSaved] = useState(loadPeople);
  const people = useMemo(() => byNextDay(saved), [saved]);
  return {
    people,
    add: (person) => {
      const next = [person, ...saved.filter((p) => personKey(p) !== personKey(person))].slice(
        0,
        PEOPLE_LIMIT,
      );
      if (!savePeople(next)) return false;
      setSaved(next);
      return true;
    },
    remove: (person) => {
      const next = saved.filter((p) => personKey(p) !== personKey(person));
      savePeople(next);
      setSaved(next);
    },
  };
}
