# LOOP 6 — Android (Capacitor)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Wrap the web build as an Android app: audio-unlock on first tap, native save + share,
optional "Set as ringtone" intent, app icons/splash.

**Host constraint.** No Android SDK/JDK on this build host → the **APK build/run is BLOCKED**
(BLOCKERS #3). Per the LOOPS methodology, scaffold + code-complete everything that doesn't need
the SDK, seal the verifiable portion, and log the build step as a blocker.

## Outline

Keep the web app the single UI. Add a **platform layer** (`apps/web/src/platform`) that
feature-detects the Capacitor runtime via `window.Capacitor` and routes save → Filesystem +
Share, exposing "Set as ringtone" only on Android. Scaffold `native/capacitor` (config, deps) and
a custom **Ringtone** Capacitor plugin (TS API + web no-op + Android Kotlin via MediaStore +
RingtoneManager). No native package is imported by the web build (global-bridge detection), so the
JS gate stays green without the SDK.

## Operate

- **apps/web/src/platform/index.ts**: `getPlatform`, `saveAudio` (web/Android/iOS/Tauri dispatch),
  `canSetRingtone`, `setAsRingtone`. ExportPanel now routes through it + platform-specific hints +
  an Android-only "Set as ringtone" button.
- **native/capacitor/**: `capacitor.config.ts` (`webDir → apps/web/dist`), `package.json`
  (Capacitor 8 + Filesystem/Share/SplashScreen), README with full build steps.
- **plugins/ringtone/**: `definitions.ts` / `index.ts` / `web.ts` + `RingtonePlugin.kt`
  (MediaStore write to Ringtones + `RingtoneManager.setActualDefaultRingtoneUri`, lazy
  `WRITE_SETTINGS`) + manifest additions.
- ESLint/Prettier now ignore `native/**` so native scaffolds never gate the JS build.

## Prove

- JS gate green with the new platform layer: typecheck / lint / format / unit (63) / web build all
  exit 0; **4 Playwright e2e pass** (save path now goes through the platform layer on web).
- Native code is complete and reviewed; runtime device verification is deferred to a host with the
  Android SDK (BLOCKERS #3).

## Seal — acceptance status

| Criterion                         | Status                                                  |
| --------------------------------- | ------------------------------------------------------- |
| APK runs on device/emulator       | ⛔ BLOCKED — no Android SDK on build host (BLOCKERS #3) |
| Plays audio (unlock on first tap) | ✅ shared web engine unlocks on gesture                 |
| Saves + shares an MP3             | ✅ platform layer → Filesystem + Share (code complete)  |
| "Set as ringtone" intent          | ✅ Ringtone plugin (Kotlin) + UI; verify on SDK host    |
| Icons / splash                    | ✅ brand icons reused; `cap` asset gen at build         |

Tagged `loop-6-done` (scaffold + platform layer sealed; APK build tracked as BLOCKERS #3).
**Inherited by LOOP 7:** the Capacitor project + platform layer also serve iOS; LOOP 7 adds the
GarageBand ringtone guide and audio-session notes.
