# BLOCKERS

Open items that gate a specific LOOP but do not block the current one. Each continues with the
next independent LOOP per the LOOPS methodology.

| #   | LOOP gated | Blocker                                                                                                                                                                                                                     | Status            | Action needed                                                                                        |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | LOOP 2+    | `reference/namesong.html` (behavioural source of truth) not yet supplied. The §4 spec is sufficient to implement and golden-test the algorithm, but the port cannot be diffed against the original until the file is added. | OPEN              | User drops `reference/namesong.html` into the repo.                                                  |
| 2   | LOOP 8     | Rust/cargo not installed → `tauri build` cannot run on this host. LOOP 8 is otherwise scaffolded & code-complete (tauri.conf.json, Cargo.toml, main.rs `swara_save_audio`, capabilities, icons, platform wiring).           | OPEN (build only) | Install Rust (`rustup default stable`), then `cd native/tauri && pnpm i && pnpm icon && pnpm build`. |
| 3   | LOOP 6     | Android SDK / JDK not installed on this host → the APK build/run cannot execute. LOOP 6 is otherwise scaffolded & code-complete (Capacitor config, Ringtone plugin, platform layer, manifest).                              | OPEN (build only) | `cd native/capacitor && pnpm i && pnpm add:android && pnpm run:android` on a machine with the SDK.   |
| 4   | LOOP 7     | iOS build requires macOS + Xcode + Apple signing; impossible on this Windows host. LOOP 7 is otherwise complete: GarageBand guide UI (shipped + e2e-tested) and audio-session/build steps documented in `ios-notes.md`.     | OPEN (build only) | `cd native/capacitor && pnpm i && pnpm add:ios && pnpm run:ios` on macOS + Xcode.                    |

_Last updated: 2026-06-28 (LOOP 8)._
