/** UI language selection — kept free of React/store imports so the store can use it. */

export type Lang = 'en' | 'hi' | 'or';

/**
 * Languages offered to visitors, in the switcher and from the browser's preference. Odia is complete
 * but waits for a native speaker's check: add 'or' here to release it (ADR-0015).
 */
export const LANGS: readonly Lang[] = ['en', 'hi'];
/** Every language that can be shown. A saved choice may name one that is not offered yet. */
const ALL: readonly Lang[] = ['en', 'hi', 'or'];

/** Each language named in itself, for the switcher. */
export const LANG_LABELS: Readonly<Record<Lang, string>> = {
  en: 'English',
  hi: 'हिन्दी',
  or: 'ଓଡ଼ିଆ',
};

const KEY = 'swara.lang';

/** Remembered choice, else the browser's preference (Hindi for `hi-*`), else English. */
export function initialLang(): Lang {
  try {
    const saved = globalThis.localStorage?.getItem(KEY);
    const known = ALL.find((l) => l === saved);
    if (known) return known;
  } catch {
    // Storage blocked — fall through to the browser preference.
  }
  const first = globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language ?? 'en';
  const code = first.toLowerCase().split('-')[0];
  return LANGS.find((l) => l === code) ?? 'en';
}

export function rememberLang(lang: Lang): void {
  try {
    globalThis.localStorage?.setItem(KEY, lang);
  } catch {
    // Not persisted; the choice still applies for this visit.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}
