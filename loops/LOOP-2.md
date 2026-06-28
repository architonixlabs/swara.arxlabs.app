# LOOP 2 — `core/sequence` (the mapping)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Implement the deterministic text→note model exactly per §4: letter→note (degree,
octave, smoothing, clamp), harmony voice, and rhythm (vowel/consonant/rest units). Lock it with
golden tests.

**Scope (in).** `packages/core/src/sequence.ts` → `buildSequence(text, scale, root)` returning a
`Sequence` of `Step`s (note/rest) with `midi`, `harmonyMidi`, `units`, `startUnit`. Golden +
determinism + boundary tests, incl. the `"Ram Chandra Samal" @ D / pentatonic-major` fixture.

**Scope (out).** Tempo/swing→time scheduling, chords, drums (LOOP 3 arrangement). Tempo-free here.

**Acceptance (§7).** Goldens pass; determinism test passes; gate green.

## Outline

`buildSequence` walks the text char by char: `a–z` (lower-cased) → note via
`i=code-97`, `deg=i%len`, `oct=⌊i/len⌋`, `midi=root+scale[deg]+12·oct`; smooth toward `prev`
while `|Δ|>7`; clamp into `[root-2, root+19]`; `prev=midi`. Harmony = diatonic third above
(`hdeg=deg+2`). Units: vowel(`aeiouy`)=2 else 1; rest space/other=1, `.,!?;:`=2. `startUnit` is
the running cumulative sum. **Tests written first** from a hand-derived §4 fixture (not echoed
from the implementation).

## Operate

Branch `loop/2-sequence`. `sequence.ts` exports `buildSequence`, `melodyNotes`, the `Step`/
`NoteStep`/`RestStep`/`Sequence` types, and the §4 constants (`VOWELS`, `LONG_REST_PUNCTUATION`,
range/smoothing offsets). Re-exported from `@swara/core`. Strict-TS safe under
`noUncheckedIndexedAccess` (non-null asserts on in-range scale indices).

## Prove

Gate green, 2026-06-28: **39 tests** (3 files). Golden `"Ram Chandra Samal" @ D /
pentatonic-major` asserts the exact, hand-derived arrays:

- melody MIDI `[66,62,66,66,66,62,69,69,66,62,69,62,66,62,64]`
- harmony MIDI `[71,66,71,71,71,66,74,74,71,66,74,66,71,66,69]`
- per-step units `[1,2,1,1,1,1,2,1,1,1,2,1,1,2,1,2,1]`, total **22 units**, 15 notes / 2 rests.

Plus: determinism (same input → identical steps), case-insensitivity, smoothing ≤ 7 semitones,
range clamp over a long phrase, vowel/consonant/rest unit rules, non-ASCII→rest, empty input.
Build / typecheck / lint / format all exit 0.

## Seal

- **Shipped:** the locked, golden-tested mapping. Tagged `loop-2-done`.
- **Changed from plan:** added `melodyNotes` helper; kept timing out of `sequence` (moved to the
  LOOP 3 arrangement) so the sequence stays tempo-free and golden-stable.
- **Inherited by LOOP 3:** `Sequence.steps` + `startUnit` feed the arrangement scheduler (swing,
  chords per 8-unit measure, drums); `harmonyMidi` feeds the harmony voice; the `minor` scale
  flag selects the chord set.
