# LOOP 15 — Phase 3: Curation (vibes)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal
> The roundtable's Phase 3: curation = trust. Intentional, not infinite.

## Locate

**Goal.** A small set of **hand-tuned "vibe" presets** that always sound good, and a genuinely
**curated Surprise** (a beautiful phrase paired with the sound that suits it).

**Acceptance.** One tap applies a complete, pleasing sound to your own text; Surprise pairs a
curated phrase with its vibe; gate + e2e green; a11y preserved.

## Outline

`state/presets.ts` holds six hand-tuned `Preset`s (scale/key/instrument/tempo/swing/voices) — e.g.
Moonlit (hirajoshi/bells), Lo-fi night (minor/pluck/swing), Music box, Cinematic (pad), Festival.
A preset sets the _sound_, your text stays. `applyPreset(name)` in the store; `surprise()` now
pulls from `CURATED` (phrase + preset). A chip row (`Presets`) is the curation surface.

## Operate

- **web/state/presets.ts**: `PRESETS` (typed against `@swara/core` enums) + `CURATED` + `findPreset`.
- **web/state/store.ts**: `applyPreset` action; `surprise()` rewritten to apply a curated phrase +
  its vibe (replaces the old ad-hoc list).
- **web/components/Presets.tsx** + chip styling; wired into `App` above the controls.

## Prove

- **13 e2e green** (+1): clicking the "Lo-fi night" chip sets Mood=minor / Key=E / Instrument=pluck.
  Existing suite (export determinism, a11y, haptics, duet, share card) still green.
- JS gate (typecheck / lint / format / 72 unit / web build) all exit 0. Preset enum-correctness is
  guaranteed at compile time (typed against the core unions).

## Seal

- **Shipped:** curated vibes + a curated Surprise — the product now feels _intentional_, the
  difference between a toy and something people trust. **Phase 3 complete.** Tagged `loop-15-done`.
- **Roadmap done:** Phase 1 (structure + duet + share card) ✅ · Phase 2 (haptics native moment) ✅
  · Phase 3 (curation) ✅. The world-class plan the room agreed on is fully built; remaining native
  _device/installer_ builds are toolchain-gated (BLOCKERS), not feature gaps.
