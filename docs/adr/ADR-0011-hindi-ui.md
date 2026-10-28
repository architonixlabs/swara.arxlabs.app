# ADR-0011 — Hindi UI with a typed, dependency-free dictionary

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 24

## Context

Swara now speaks Indian scripts, ragas and sargam, but its interface was English-only. A large
share of its audience reads Hindi first.

## Decision

- **`apps/web/src/i18n/`**: `en.ts` (the source table, `as const`), `hi.ts` typed as
  `Record<MessageKey, string>` — **a missing Hindi string fails the build** — and `index.ts`
  (`useT`, `translate`, and `richText` for templates that embed React nodes, so word order can
  differ between languages). No i18n library: ~240 keys do not justify a runtime dependency.
- **English values are the exact prior literals.** Every accessible name the e2e/axe suites assert
  is unchanged; template-literal keys (`occasionTitle.${id}`, `export.hint.${platform}`) are
  type-checked against both tables.
- **Language choice is device-local:** remembered choice, else the browser's _first_ preference
  (`hi-*` → Hindi), else English. `<html lang>` follows it. The switch lives in the footer so the
  first Tab still lands on the composer (an existing keyboard-order guarantee).
- Gift titles are rendered from the occasion id in the **recipient's** language. The keepsake and
  video use the UI language; the server-rendered OG card and crawler meta stay English (the
  service has no language signal, and previews must be stable for caches).
- **Typography:** letter-spacing is reset for Hindi (`html:lang(hi)`), because tracking pulls
  apart Devanagari's shaped clusters.

## Consequences

- E2E covers the switch, persistence, a `hi-IN` browser greeting a Diwali gift in Hindi, an axe AA
  scan in Hindi, and a guard that no untranslated English leaks into the main Hindi view.
- Adding a language is a new table typed against `MessageKey` plus an entry in `LANGS`.
