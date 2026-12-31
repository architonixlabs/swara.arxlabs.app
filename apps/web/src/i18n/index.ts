/**
 * Tiny, dependency-free i18n. English is the source; Hindi and Odia are typed against it so a missing
 * string fails the build. The language is device-local (store `lang`), detected from the browser
 * on first visit and remembered.
 */

import { Fragment, createElement, useCallback, type ReactNode } from 'react';
import { useStore } from '../state/store.js';
import { EN, type MessageKey } from './en.js';
import { HI } from './hi.js';
import { OR } from './or.js';
import type { Lang } from './lang.js';

export type { MessageKey } from './en.js';
export { LANGS, LANG_LABELS, type Lang } from './lang.js';

type Vars = Readonly<Record<string, string | number>>;

const TABLES: Readonly<Record<Lang, Readonly<Record<MessageKey, string>>>> = {
  en: EN,
  hi: HI,
  or: OR,
};

/** Translate a key, filling `{placeholders}`. */
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  let text = TABLES[lang][key];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export type Translate = (key: MessageKey, vars?: Vars) => string;

/** The translator for the current UI language (re-renders when it changes). */
export function useT(): Translate {
  const lang = useStore((s) => s.lang);
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}

/**
 * Fill a translated template with React nodes, e.g. a bolded name inside a sentence whose word
 * order differs between languages: `richText('🎶 {name} was shared', { name: <strong>…</strong> })`.
 */
export function richText(template: string, nodes: Readonly<Record<string, ReactNode>>): ReactNode {
  const parts = template.split(/(\{\w+\})/g);
  return createElement(
    Fragment,
    null,
    ...parts.map((part, i) => {
      const key = /^\{(\w+)\}$/.exec(part)?.[1];
      return createElement(Fragment, { key: i }, key && key in nodes ? nodes[key] : part);
    }),
  );
}
