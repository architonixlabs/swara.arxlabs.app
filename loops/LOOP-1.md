# LOOP 1 — `core/theory`

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Implement the music-theory primitives every later LOOP builds on: the eight scales,
the six key roots, `midiToFreq`, and `noteLabel`. Pure, deterministic, 100% tested.

**Scope (in).** `packages/core/src/theory.ts` exporting the §4 scale table (with each scale's
`minor` flag), key-root map + defaults, `midiToFreq`, `noteLabel`/`noteName`/`octaveOf`. Re-export
from `core/index.ts`. Full unit tests incl. boundary notes.

**Scope (out).** Text→note mapping, harmony, rhythm (LOOP 2). No DOM, no audio nodes.

**Files touched.** `packages/core/src/theory.ts`, `packages/core/src/index.ts`,
`packages/core/test/theory.test.ts`, docs/CHANGELOG.

**Acceptance (per CLAUDE.md §7).** Unit tests for every scale + boundary notes; `tsc --noEmit`
clean; whole gate green.

## Outline

**API**

- `ScaleName` union + `SCALES: Record<ScaleName, ScaleDef>` where
  `ScaleDef = { name; semitones: readonly number[]; minor: boolean }`. Semitone tables and
  `minor` flags exactly per §4 (minor-ish: pentatonic-minor, minor, dorian, hirajoshi, blues).
- `KeyName` union + `KEY_ROOTS: Record<KeyName, number>` (C60 D62 E64 F65 G67 A69).
  `DEFAULT_KEY='D'`, `DEFAULT_SCALE='pentatonic-major'`.
- `midiToFreq(midi)` = `440 * 2 ** ((midi - 69) / 12)` (A4=69→440 Hz).
- `noteName(midi)` (sharp spelling), `octaveOf(midi)` (MIDI 60 = C4), `noteLabel(midi)` = name+octave.

**Tests first.** Assert each scale's exact semitone array + `minor` flag; key roots; `midiToFreq`
at A4/A5/A3 and middle C; `noteLabel` across an octave incl. boundaries (MIDI 0 = C-1, 21 = A0,
108 = C8); determinism.

## Operate

Branch `loop/1-theory`.

- `packages/core/src/theory.ts`: `ScaleName`/`ScaleDef`/`SCALES` (eight scales, exact §4
  semitones + `minor` flags), `SCALE_NAMES`; `KeyName`/`KEY_ROOTS`/`KEY_NAMES`; `DEFAULT_KEY='D'`,
  `DEFAULT_SCALE='pentatonic-major'`; `midiToFreq`, `noteName` (sharp spelling), `octaveOf`
  (MIDI 60 = C4), `noteLabel`; `getScale`, `rootForKey`.
- `index.ts` re-exports the theory surface (`export * from './theory.js'`).
- Strict-TS care: pitch-class lookup uses non-null assert on a guaranteed-in-range index
  (`noUncheckedIndexedAccess` is on); negative MIDI handled via `((x % 12) + 12) % 12`.

## Prove

Gate green, 2026-06-28:

| Step      | Result                                                            |
| --------- | ---------------------------------------------------------------- |
| Test      | ✓ **24 passed** (2 files) — scales, keys, defaults, freq, labels |
| Build     | ✓ core emit + web build                                          |
| Typecheck | ✓ both projects                                                  |
| Lint      | ✓ exit 0                                                         |
| Format    | ✓ exit 0                                                         |

Coverage of acceptance: every scale asserted against its exact §4 offsets + `minor` flag; the
minor-ish set verified; all six key roots; `midiToFreq` anchored at A3/A4/A5 + middle C + the
semitone ratio; `noteLabel` across boundary notes (MIDI 0 → C-1, 21 → A0, 60 → C4, 108 → C8,
127 → G9) and octave seams; determinism checked.

## Seal

- **Shipped:** the complete theory layer — scales, key roots, MIDI↔freq, note labelling — pure
  and fully unit-tested (24 assertions). Tagged `loop-1-done`.
- **Changed from plan:** added small ergonomic helpers (`getScale`, `rootForKey`, `SCALE_NAMES`,
  `KEY_NAMES`) beyond the literal four; no scope change.
- **Inherited by LOOP 2 (`core/sequence`):** `SCALES`/`KEY_ROOTS`/defaults are the inputs to
  `buildSequence(text, scale, root)`; the `minor` flag will drive chord-set selection. Golden
  tests (incl. `"Ram Chandra Samal" @ D / pentatonic-major`) come next — `reference/namesong.html`
  is still outstanding (BLOCKERS #1) but the §4 spec is sufficient to implement and lock goldens.
