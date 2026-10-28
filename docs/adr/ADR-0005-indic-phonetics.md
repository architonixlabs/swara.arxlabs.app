# ADR-0005 — Indic scripts sound their phonetic spelling

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 17

## Context

Swara (स्वर) is an Indian word and much of its sharing happens over WhatsApp in India, yet names
written in Indian scripts were second-class:

- Every non-ASCII letter grapheme was FNV-hashed into the a–z space, so `राम` and `Ram` played
  unrelated tunes, and the vowel rhythm (vowel = 2 units) was lost — every Indic syllable was a
  1-unit note, so `राम` lasted 2 units against `Ram`'s 4.
- Steps were `Intl.Segmenter` graphemes. Unicode 15.1 changed Indic conjunct segmentation
  (`स्ते` became one grapheme instead of `स्` + `ते`), so **the same Hindi name could produce
  different tunes in different browsers** — a silent break of determinism (§0).
- The OG card service bundled only Latin font subsets on a font-less Alpine image, so Indic names
  rendered as tofu boxes in every social preview.

## Decision

1. **Phonetic romanization in `core`** (`indic.ts`). Indic runs are parsed at the **code-point**
   level into aksaras and romanized to a plain, diacritic-free spelling (IAST without marks:
   `ā→a`, `ī→i`, `ś/ṣ→sh`, nukta forms `ज़→z`, `फ़→f`, `ड़→d`). One offset table serves all nine
   blocks (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam)
   thanks to their shared ISCII layout; a handful of script-specific letters are overridden.
2. **Schwa deletion** for the North-Indian scripts only: drop the word-final inherent vowel
   (`राम → ram`) and apply Ohala's medial rule right-to-left (V C _ C V: `रचना → rachna`).
   Conjuncts and nasalised syllables keep their vowel (`नरेन्द्र → narendra`). Dravidian scripts
   keep the inherent vowel. Anusvara → `m` before labials (`चंपा → champa`) and word-finally in
   Telugu/Kannada/Malayalam (`മലയാളം → malayalam`), else `n`.
3. **Each Latin letter becomes a step through the unchanged ASCII mapping**, so `राम` is
   note-for-note and beat-for-beat identical to `ram`. Steps gain optional `source` (the
   syllable's original text) and `cluster` (its index) so the UI lights the original glyph while
   its letters play. ASCII/Latin and other-script steps carry neither key — their shape is
   unchanged.
4. The danda (`।`, `॥`) joins the 2-unit sentence-punctuation rests.
5. The OG image bundles the nine Noto Sans Indic families (700 weight) and lists them as name-line
   fallbacks.

## Consequences

- **All ASCII/Latin goldens are untouched.** Indic outputs change by design; the old hashed
  Devanagari/Tamil expectations were replaced with equivalence tests against the golden ASCII
  mapping, plus 20 hand-derived spellings across all nine scripts.
- Indic determinism no longer depends on the engine's Unicode version.
- Romanization is a heuristic: some names have several popular spellings (`ई` → `i`, so `दीपिका`
  plays as "dipika", not "deepika"). Equivalence with the user's exact Latin spelling is common,
  not guaranteed. The UI shows the spelling it plays ("Plays as “ram”").
- Shared links made before this change still decode, but an Indic tune now sounds different from
  the one its sender heard on v1.0.
- Arabic, Cyrillic, CJK and other scripts keep the hashed mapping; transliterating them is a
  possible follow-up using the same `source`/`cluster` mechanism.
