/**
 * "My people": names with a birthday or an anniversary, kept on this device only. Every entry is
 * checked again on each load, and a browser that refuses storage simply has an empty list.
 */

import { daysUntil, isYearlyDate, normalizeFrom } from '@swara/core';

const KEY = 'swara.people.v1';
export const PEOPLE_LIMIT = 200;
/** How many days ahead a date is brought up. */
export const SOON_DAYS = 7;

export type PersonDay = 'birthday' | 'anniversary';

export interface Person {
  readonly name: string;
  readonly kind: PersonDay;
  readonly month: number;
  readonly day: number;
}

export interface UpcomingPerson extends Person {
  /** Days from today; 0 on the day. */
  readonly inDays: number;
}

export const personKey = (p: Person): string =>
  `${p.kind}|${p.month}|${p.day}|${p.name.toLowerCase()}`;

export function loadPeople(): Person[] {
  try {
    const entries = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(entries)) return [];
    const out = new Map<string, Person>();
    for (const e of entries as Array<Partial<Person> | null>) {
      if (typeof e?.name !== 'string' || typeof e.month !== 'number' || typeof e.day !== 'number') {
        continue;
      }
      const name = normalizeFrom(e.name);
      const kind = e.kind === 'anniversary' ? 'anniversary' : 'birthday';
      if (!name || !isYearlyDate(e.month, e.day)) continue;
      const person: Person = { name, kind, month: e.month, day: e.day };
      out.set(personKey(person), person);
    }
    return [...out.values()].slice(0, PEOPLE_LIMIT);
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses to store. */
export function savePeople(people: readonly Person[]): boolean {
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(people));
    return true;
  } catch {
    return false;
  }
}

/** Everyone, soonest first. */
export function byNextDay(people: readonly Person[], now = new Date()): UpcomingPerson[] {
  const today = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  return people
    .map((p) => ({ ...p, inDays: daysUntil(p.month, p.day, today) }))
    .sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name));
}
