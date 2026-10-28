# LOOP 24 — Hindi UI

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** The whole app in Hindi for people who read Hindi first, without changing a single
English accessible name.

**Acceptance.** Every visible string translated (typed completeness); auto-detection + a
remembered switch; English e2e untouched; Hindi passes axe AA; gate green.

## Outline

A typed dictionary with English as the source of truth (ADR-0011). Components swap literals for
`t()`; rich sentences use `richText` so Hindi word order works.

## Operate

- `i18n/{en,hi,index,lang}.ts`; store `lang` + `setLang`; footer language switch; `<html lang>`.
- Converted App, Presets, Controls, NoteNames, PianoRoll, HowItWorks, RingtoneGuide, GiftPanel,
  CompareNames, MyTunes, ShareBar, ExportPanel, Embed; keepsake/video text follows the UI language.
- Hindi typography: tracking reset under `html:lang(hi)`.

## Prove

- **E2E** `i18n.spec` (3): switch → Hindi labels/play/hint → reload remembers → back to English;
  a `hi-IN` browser gets the Diwali gift title in Hindi with focus on "इसे बजाएँ" and **0 axe
  violations**; no untranslated English in the main Hindi view. Full suite 48 green.
- The existing keyboard test caught the switch stealing the first Tab from the composer — moved
  to the footer. Visual review at 1100 px and 375 px fixed letter-spaced Devanagari.
- **Gate:** `audit:prod` flagged a new critical advisory (GHSA-rvm3-566m-v7fv) in the _baseline_
  `@capacitor/android`/`ios` 8.5.0; bumped core/cli/android/ios to 8.5.3 (8.6.0, published the day
  before, deliberately not taken). Audit clean.

## Seal

- **Shipped:** Swara in Hindi. Tagged `loop-24-done`. Decision: ADR-0011.
