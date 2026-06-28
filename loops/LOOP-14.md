# LOOP 14 — Phase 2: the native moment (haptics + widget/ringtone)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal
> The roundtable's Phase 2: one undeniable native feature. Haptics is buildable today; the
> widget is native-gated.

## Locate

**Goal.** Make Swara worth _installing_, not just bookmarking: a light haptic on every note
(your name plays into your hand), plus the iOS home-screen widget and the ringtone path.

**Host constraint.** The iOS widget needs macOS + Xcode (BLOCKERS #4); the Android quick-tile
needs the SDK (#3). Haptics + the ringtone flow ship/are documented now.

## Outline

`haptic()` in the platform layer pulses on each note, preferring **Capacitor Haptics** (native)
and falling back to the **Web Vibration API** (Android web; no-op on desktop/iOS Safari). A
device-local "Haptics" toggle (not part of the shared tune). The widget is specified for the
macOS build host (App Group snapshot + `swara://` deep-link). Ringtone is the existing
plugin/GarageBand flow.

## Operate

- **web/platform/index.ts**: `haptic()` (Capacitor Haptics → Web Vibration fallback, never throws).
- **web/App.tsx**: fire `haptic()` from the per-note `onStep` (both play paths) when enabled.
- **web/state/store.ts**: `haptics` (default on) + `setHaptics`. **Controls**: "Haptics" toggle.
- **native/capacitor**: `@capacitor/haptics` dep; `widget-notes.md` (WidgetKit + App Group +
  quick-tile spec, gated on the toolchains).

## Prove

- **12 e2e green** (+1): a `native.spec` spies `navigator.vibrate` and confirms it pulses per note
  while playing. Existing suite (export determinism, a11y, share card, duet) still green.
- JS gate (typecheck / lint / format / 72 unit / web build) all exit 0. Haptics is a no-op on
  desktop so it never disrupts the gate or perf.

## Seal — acceptance status

| Criterion                                  | Status                                                       |
| ------------------------------------------ | ------------------------------------------------------------ |
| Haptic on each note (device)               | ✅ shipped + toggle (Capacitor Haptics + Web Vibration)      |
| Ringtone (Android intent / iOS GarageBand) | ✅ from LOOP 6/7                                             |
| iOS home-screen widget                     | ⛔ scaffolded/documented — needs macOS + Xcode (BLOCKERS #4) |
| Android quick-tile                         | 📄 documented — build with the Android target (BLOCKERS #3)  |

Tagged `loop-14-done`. **Next:** Phase 3 — curation (curated Surprise + hand-tuned mood/instrument
presets that always sound good).
