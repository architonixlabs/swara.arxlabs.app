# native/capacitor — Android + iOS shells

Capacitor wraps the **same built web app** (`apps/web/dist`) for Android (LOOP 6) and iOS
(LOOP 7). The web app is the single UI; native capabilities (save, share, ringtone) are reached
through the platform layer at [`apps/web/src/platform/index.ts`](../../apps/web/src/platform/index.ts),
which feature-detects the Capacitor runtime — so nothing in the web build depends on native packages.

## Status (LOOP 6 — Android)

Scaffolded and ready to build; **the APK build itself is BLOCKED on this host** (no Android SDK /
JDK — see [../../BLOCKERS.md](../../BLOCKERS.md) #3). Everything that does not require the SDK is in
place:

- `capacitor.config.ts` — appId `com.architonixlabs.swara`, `webDir → ../../apps/web/dist`.
- `package.json` — Capacitor 8 + Filesystem + Share + SplashScreen, with `sync`/`run` scripts.
- Custom **Ringtone plugin** (`plugins/ringtone`): TS API + web no-op + Android `RingtonePlugin.kt`
  (MediaStore write + `RingtoneManager`), plus the manifest permission additions.
- Web platform layer routes save → Capacitor Filesystem + Share, and exposes "Set as ringtone"
  on Android only.

## Build (on a machine with the Android SDK)

```bash
# 1. Build the web app
pnpm --filter @swara/web build

# 2. Install native deps + add the Android platform (first time)
cd native/capacitor
pnpm install
pnpm add:android            # npx cap add android

# 3. Wire the Ringtone plugin
#    - add plugins/ringtone as a local dependency and `cap sync`
#    - copy RingtonePlugin.kt into the android app package and register it
#    - merge android-manifest-additions.xml into AndroidManifest.xml

# 4. Sync + run
pnpm sync                   # build web + cap sync
pnpm run:android            # or: pnpm open:android  (then run from Android Studio)
```

## Acceptance (LOOP 6) — status

| Criterion | Status |
|-----------|--------|
| APK runs on a device/emulator | ⛔ BLOCKED (no Android SDK on build host) |
| Plays audio (audio-unlock on first tap) | ✅ web engine unlocks on gesture (shared) |
| Saves + shares an MP3 | ✅ platform layer → Filesystem + Share (code complete) |
| "Set as ringtone" intent | ✅ Ringtone plugin implemented (Kotlin) + UI; runtime-verify when SDK available |
| App icons / splash | ⏳ generated PWA icons reused; `cap` asset gen on build |

iOS specifics live in [LOOP 7](../../loops/LOOP-7.md).
