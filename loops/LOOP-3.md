# LOOP 3 — arrangement + live web engine + piano-roll UI

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Make Swara play in the browser: an engine-agnostic arrangement scheduler (melody,
harmony, chords, drums, instruments, reverb/compressor chain) plus the React shell — input,
Play/Stop, ribbon highlight, animated piano-roll, all controls, Surprise + Random-name, toast —
on the brand tokens.

**Scope (in).** `core/arrangement.ts` (pure `Score`); `apps/web` audio (`synth.ts`,
`LiveEngine.ts`), state (`store.ts`), viz (`PianoRoll.tsx`), components, `App.tsx`, styles;
Playwright smoke.

**Scope (out).** Export/ringtone (LOOP 4), share/PWA (LOOP 5).

**Acceptance (§7).** Plays in the browser, visuals sync, controls restart cleanly mid-play,
Playwright smoke (load → type → play → settings change) green.

## Outline

ADR-0002 splits purity: the **`Score`** (pure, in `core`) is the contract; Web-Audio synthesis
lives in `web` and is shared by the live engine and (LOOP 4) the offline renderer.
`buildArrangement` emits time-ordered melody/harmony/chord/drum events per §4 (8-unit measures,
swung drums, mood-driven chord set). `synth.scheduleScore(ctx,…)` builds the §4 instruments +
master chain (lowpass → convolver reverb send 0.22 + dry → master 0.82 → compressor → output).
`LiveEngine` owns the `AudioContext`, unlock-on-gesture, play/stop/loop, ribbon timers. Zustand
store derives the `Score`; `App` restarts the engine on any settings change mid-play.

## Operate

- **core/arrangement.ts** (+12 tests): `Score`/`ToneEvent`/`DrumEvent`, `buildArrangement`,
  `unitDuration`, `swingOffset`, chord sets, gains, `Instrument`/`INSTRUMENTS`. Re-exported.
- **web/audio/synth.ts**: `buildMasterChain` + `scheduleScore` against any `BaseAudioContext`;
  five §4 instruments; kick/snare/hat synthesis.
- **web/audio/LiveEngine.ts**: unlock, play/stop/loop, highlight scheduling, dispose.
- **web/state/store.ts**: Zustand store, `selectSequence`/`selectScore`, Surprise/Random-name.
- **web/viz/PianoRoll.tsx**: DPR-aware canvas, pitch grid, note blocks, active-step playhead.
- **web/components**: `Controls`, `Ribbon`, `Toast`; **App.tsx** wires it all; brand styling in
  `styles/app.css` (+ tokens).
- CI: added a Playwright `e2e` job.

## Prove

- Unit/golden: **51 tests** green (12 new arrangement tests — timing, swing, mood chord sets,
  drum pattern, determinism, empty input).
- **Playwright smoke green** (chromium): load → type "Ada Lovelace" → piano-roll visible → Play
  (audio unlocks, button flips to Stop) → change Mood=lydian + Key=A mid-play (clean restart, no
  page errors) → Stop. `1 passed (5.5s)`.
- Build / typecheck / lint / format all exit 0; web bundle builds with PWA SW.

## Seal

- **Shipped:** a playable Swara — deterministic `Score`, faithful §4 synthesis + master chain,
  live engine, canvas piano-roll, full controls, brand UI. Tagged `loop-3-done`.
- **Changed from plan:** ADR-0002 moved offline-render orchestration out of `core` into `web`
  (Web-Audio can't be pure/Node-testable); `core` keeps the pure `Score` + encoders. Engine
  singleton via lazy `useState` (not a render-time ref) to satisfy react-hooks lint.
- **Inherited by LOOP 4:** `scheduleScore` already targets any `BaseAudioContext` → reuse it with
  `OfflineAudioContext` for WAV/MP3/ringtone render; `Score.durationSec` + the output gain node
  are the ringtone loop-length + fade hooks.
