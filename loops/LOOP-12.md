# LOOP 12 — Song structure (musical depth)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal
> First slice of the "world-class" roadmap agreed in the design roundtable: **make the music
> worth sharing** before scaling virality.

## Locate

**Goal.** Turn the flat single-pass arrangement into a shaped song — an intro→build→resolve
dynamic arc, lighter intro/outro drums, and a real cadence to the tonic — using only inputs we
already parse. Stay deterministic; don't break the golden contracts.

**Acceptance.** Structured output is deterministic and tested; the original flat arrangement +
all goldens still pass; share links round-trip the new flag; full gate + 9 e2e green.

## Outline

Add `structure: boolean` to `ArrangementSettings` (gated; flat when off → legacy goldens hold).
When on, `buildArrangement`: (1) a per-measure **intensity arc** scales melody/harmony/chord
gains (quiet intro → full → eased final measure); (2) **intro drops the snare**, **outro thins
to a single kick + soft hats**; (3) appends a **resolving tonic note (+ tonic chord)** in a half-
measure tail. Thread through the store + a "Structure" toggle + the share hash (new optional key
`x`, old links default it on).

## Operate

- **core/arrangement.ts**: `structure` setting + `INTRO_INTENSITY`/`RESOLVE_INTENSITY`/
  `RESOLVE_UNITS`; `measureIntensity` arc; conditional intro/outro drums; appended cadence.
  `DEFAULT_SETTINGS.structure = true`.
- **core/share.ts**: `ShareState.structure` + wire key `x?` (back-compat: missing → `true`).
- **web/state/store.ts**: `structure` state (default on) + `setStructure`; threaded into
  `selectScore` / `selectShareState` / `applyShareState`; App restart-key includes it.
- **web/components/Controls.tsx**: "Structure" toggle.

## Prove

- Unit **69 green** (+6): structure appends a tonic resolve note (no step) and extends
  `durationSec`; flat mode unchanged (no resolve, exact whole-measure duration); dynamic arc makes
  intro notes quieter (min gain = 0.6); intro/outro drum thinning (10 measures → 16 snares, 19
  kicks); determinism with structure on. Original goldens + flat arrangement assertions untouched
  (helper sets `structure:false`).
- Share: round-trips `structure`; **legacy links without `x` decode `structure:true`**.
- **9 e2e green** — export determinism (≤1 LSB) holds with structure on by default; deep-link
  reproduces the exact tune.

## Seal

- **Shipped:** shaped songs with a real ending — the highest-leverage musical upgrade, fully
  deterministic, backward-compatible. Tagged `loop-12-done`.
- **Roadmap position:** Phase 1, piece 1 of 3. Next: the **share card** (viral artifact) and the
  **duet** (two interweaving names), then the native widget/haptics moment — all without a backend.
