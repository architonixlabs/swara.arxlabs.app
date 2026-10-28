# native/capacitor — Android + iOS shells

Capacitor wraps the same `apps/web/dist` UI for Android and iOS. Native dependencies and the local
Android ringtone plugin are pnpm workspace packages; the web bundle still reaches them only through
Capacitor's runtime global bridge.

## What is wired

- `capacitor.config.ts` points at the shared web build and disables Android mixed content.
- `@swara/capacitor-ringtone` is a real local dependency with Capacitor Android metadata, a Gradle
  library, a merged manifest, and a compiled TypeScript registration surface.
- On “Set as ringtone,” Android requests legacy storage permission only through Android 9, opens
  the system write-settings consent screen when needed, then writes the MP3 through MediaStore and
  assigns its URI. Denial returns `ok: false`, allowing the UI to fall back to ordinary save/share.
- `scripts/configure-ios-audio.mjs` configures the generated AppDelegate playback audio session.
- `scripts/configure-android-release.mjs` applies tag/build versions and environment-only signing
  configuration to the generated Android project.

## Local development

```bash
pnpm install
pnpm build:core
pnpm --filter @swara/web build
pnpm --filter @swara/capacitor-ringtone build

cd native/capacitor
pnpm add:android
pnpm sync
pnpm run:android
```

Use `pnpm add:ios` / `pnpm run:ios` on macOS. Generated `android/` and `ios/` projects are disposable:
CI generates them from the committed config and plugin package on every run.

## Verification status

TypeScript builds, Capacitor config loading, and plugin discovery metadata are locally verifiable.
CI additionally generates and compiles an unsigned Android debug app. Device behavior still needs a
real-device pass, especially the Android write-settings return flow and pre-Android-10 storage path.
Signed Android and iOS artifacts are produced only by the credential-gated release workflow.
