# Native moment — widget, haptics, ringtone (Phase 2)

The "one undeniable native feature" the roundtable agreed on. Three parts; **haptics ships in the
web build today**, the widget and the ringtone are native and gated on the toolchains
(BLOCKERS #2–4).

## Haptics — shipped (web + native)

`apps/web/src/platform/index.ts` → `haptic()` pulses a light tick on every note while playing.
It prefers the **Capacitor Haptics** plugin (native iOS/Android) and falls back to the **Web
Vibration API** (`navigator.vibrate`, Android web; a no-op on desktop/iOS Safari). Toggle:
"Haptics" in the controls (device-local, not part of the shared tune). On a real phone, your name
literally plays into your hand.

Native dep: `@capacitor/haptics` (added to `package.json`). After `cap sync` it's auto-detected by
the platform layer's global-bridge check — no web-build import.

## iOS home-screen widget — native scaffold (needs macOS + Xcode)

A WidgetKit extension that shows the melodic circuit and plays the saved tune on tap. Outline for
the macOS build host:

1. In Xcode: File → New → Target → **Widget Extension** ("SwaraWidget").
2. Render the circuit from a snapshot the app writes to the **App Group** shared container
   (`group.com.architonixlabs.swara`): on save, the web app posts the current share-hash + a PNG
   of the card (reuse `renderShareCard`) via a small Capacitor plugin; the widget reads it.
3. Tapping the widget deep-links into the app (`swara://s=<hash>`) which hydrates and plays.

This is documented rather than built — no Xcode on the Windows host (BLOCKERS #4).

## Android quick-tile / ringtone

- "Set as ringtone" is the integrated custom Ringtone plugin (`plugins/ringtone`, LOOP 6); its
  Android library is compiled by CI, while consent/device behavior still needs real-device testing.
- An optional **Quick Settings tile** that plays "today's name" is a small `TileService` —
  documented here; build it alongside the Android target (BLOCKERS #3).

## Acceptance (Phase 2) — status

| Criterion | Status |
|-----------|--------|
| Haptics on each note (device) | ✅ shipped (Capacitor Haptics + Web Vibration fallback) + toggle |
| iOS home-screen widget | 📄 concept only — no WidgetKit target is committed |
| Ringtone (Android default / iOS GarageBand) | ⚠️ code/guide shipped; Android device verification pending |
| Android quick-tile | 📄 documented — build with the Android target (BLOCKERS #3) |
