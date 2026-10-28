# LOOP 17 — Swara speaks Indic

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Make a name typed in an Indian script a first-class tune: it should sound like its
everyday spelling, keep its vowel rhythm, be deterministic on every engine, and render on share
cards.

**Acceptance.** `राम` plays exactly like `ram`; all nine major Indic scripts romanize correctly on
a hand-derived name set; Latin goldens unchanged; Indic share cards render real glyphs; gate + e2e
green.

## Outline

Evidence gathered first: `"राम"` produced 2 notes over 2 units against `"Ram"`'s 3 notes over 4
units, with unrelated pitches; `न्द्र` collapsed into one note; segmentation of conjuncts depends
on the engine's Unicode version; the OG card rendered Devanagari/Tamil as tofu. Design (ADR-0005):
a code-point-level aksara parser + romanizer in `core`, each Latin letter played through the
existing ASCII mapping, with `source`/`cluster` metadata for the UI.

## Operate

- **`core/indic.ts`:** `romanizeIndic`, `romanizeIndicWord`, `isIndicCodePoint`,
  `indicScriptOf`. ISCII offset tables, nukta forms, script overrides (Malayalam chillus, Bengali
  khanda ta, Gurmukhi tippi/bearers), Ohala schwa deletion, anusvara place-assimilation.
- **`core/sequence.ts`:** Indic runs gathered per script and sounded letter by letter; optional
  `source`/`cluster` on steps; danda added to the long-rest punctuation.
- **web:** the Ribbon collapses a syllable's letters back into its source glyph and keeps it lit
  while any of them plays; circuit nodes are labelled "Hear a (रा), …"; a "Plays as “ram”" hint.
- **og:** nine Noto Sans Indic families bundled in the image and used as name-line fallbacks.

## Prove

- **Core:** 156 unit tests (was 106): 20 hand-derived spellings across all nine scripts,
  note-for-note equivalence with the Latin spelling, schwa/anusvara rules, nukta/ZWJ/segmentation
  independence, danda rests, silent-sign rests. ASCII goldens untouched.
- **OG card:** rendered before/after: tofu boxes → correctly shaped `रामचन्द्र सामल · தமிழ்`
  (`docs/share-card-indic.png`).
- **E2E:** new `indic.spec` (hint, node labels, ribbon glyphs, identical score to Latin, syllable
  highlight) plus the full existing suite and axe AA scan.

## Seal

- **Shipped:** Indian-script names sound like themselves, everywhere, and show up on previews.
  Tagged `loop-17-done`.
- **Decision recorded:** ADR-0005.
