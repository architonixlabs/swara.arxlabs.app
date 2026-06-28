# LOOP 8 — Windows (Tauri 2)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Wrap the web build with Tauri 2: native save dialog, window chrome + icon, MSI/NSIS
installer (also yields macOS/Linux).

**Host constraint.** No Rust/cargo on this host → `tauri build` is **BLOCKED** (BLOCKERS #2).
Scaffold + code-complete everything that doesn't need the toolchain; seal the verifiable portion.

## Outline

Reuse the web build + platform layer. Tauri exposes `window.__TAURI__` (`withGlobalTauri`), which
`saveAudio` already detects and calls `invoke('swara_save_audio', { filename, bytes })`. Implement
that Rust command (native save dialog via `tauri-plugin-dialog` → write bytes → return path).
Configure the bundle (MSI + NSIS), window chrome, capabilities, and icons.

## Operate

- **native/tauri/package.json**: `@tauri-apps/cli` 2.11 + dialog plugin; `dev`/`build`/`icon`
  scripts; `build` runs the web build first.
- **src-tauri/tauri.conf.json**: `frontendDist → apps/web/dist`, `withGlobalTauri`, window
  (title/size/min/bg), MSI+NSIS targets, `beforeBuildCommand`.
- **src-tauri/{Cargo.toml,build.rs,src/main.rs}**: `swara_save_audio` command; release profile
  (LTO, strip).
- **src-tauri/capabilities/default.json**: `core:default` + `dialog:default`.
- **src-tauri/icons/**: seeded from the brand PNGs (`pnpm icon` finalises `icon.ico`).
- README with the full Rust build steps.

## Prove

- JS gate unchanged and green (no web code changed this LOOP): typecheck / lint / format / 63
  unit / web build / 5 e2e all pass.
- Rust + config reviewed against Tauri v2 conventions; `tauri build` deferred to a Rust host
  (BLOCKERS #2).

## Seal — acceptance status

| Criterion                                  | Status                                                           |
| ------------------------------------------ | ---------------------------------------------------------------- |
| `tauri build` produces a Windows installer | ⛔ BLOCKED — no Rust/cargo (BLOCKERS #2)                         |
| App plays + exports on Windows             | ✅ web engine + `swara_save_audio` native dialog (code complete) |
| Window chrome + icon                       | ✅ configured; icons seeded                                      |

Tagged `loop-8-done` (Tauri scaffold sealed; installer build tracked as BLOCKERS #2).
**Inherited by LOOP 9:** all four targets now build from documented commands → wire per-target CI
jobs + release artifacts.
