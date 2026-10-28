/** UI language selection — kept free of React/store imports so the store can use it. */

export type Lang = 'en' | 'hi';

export const LANGS: readonly Lang[] = ['en', 'hi'];

/** Each language named in itself, for the switcher. */
export const LANG_LABELS: Readonly<Record<Lang, string>> = { en: 'English', hi: 'हिन्दी' };

const KEY = 'swara.lang';

/** Remembered choice, else the browser's preference (Hindi for `hi-*`), else English. */
export function initialLang(): Lang {
  try {
    const saved = globalThis.localStorage?.getItem(KEY);
    if (saved === 'en' || saved === 'hi') return saved;
  } catch {
    // Storage blocked — fall through to the browser preference.
  }
  const first = globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language ?? 'en';
  return first.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

export function rememberLang(lang: Lang): void {
  try {
    globalThis.localStorage?.setItem(KEY, lang);
  } catch {
    // Not persisted; the choice still applies for this visit.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}
