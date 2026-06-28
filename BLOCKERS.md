# BLOCKERS

Open items that gate a specific LOOP but do not block the current one. Each continues with the
next independent LOOP per the LOOPS methodology.

| #   | LOOP gated | Blocker                                                                                                                                                                                                                     | Status | Action needed                                                 |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------- |
| 1   | LOOP 2+    | `reference/namesong.html` (behavioural source of truth) not yet supplied. The §4 spec is sufficient to implement and golden-test the algorithm, but the port cannot be diffed against the original until the file is added. | OPEN   | User drops `reference/namesong.html` into the repo.           |
| 2   | LOOP 8     | Rust/cargo toolchain not installed → `tauri build` cannot run on this machine.                                                                                                                                              | OPEN   | Install Rust (`rustup`) + platform build tools before LOOP 8. |
| 3   | LOOP 6     | Android SDK / JDK not yet verified on this machine.                                                                                                                                                                         | OPEN   | Verify/install Android Studio + SDK before LOOP 6.            |
| 4   | LOOP 7     | iOS build requires macOS + Xcode + Apple signing; not available on this Windows host.                                                                                                                                       | OPEN   | Build/sign LOOP 7 on a macOS host (documented in README).     |

_Last updated: 2026-06-28 (LOOP 0)._
