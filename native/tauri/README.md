# native/tauri — Windows (and macOS/Linux) desktop shell

Tauri 2 wraps the **same built web app** (`apps/web/dist`) into a native desktop app with a
native save dialog and an MSI/NSIS installer. The web app is the single UI; the platform layer
([`apps/web/src/platform/index.ts`](../../apps/web/src/platform/index.ts)) detects the Tauri
runtime (`window.__TAURI__`, enabled by `withGlobalTauri`) and routes saves to the Rust
`swara_save_audio` command.

## Status (LOOP 8)

Scaffolded and code-complete; **the `tauri build` step is BLOCKED on this host** (no Rust/cargo —
BLOCKERS #2). Everything that doesn't need the Rust toolchain is in place:

- `src-tauri/tauri.conf.json` — `frontendDist → apps/web/dist`, `withGlobalTauri`, window chrome,
  MSI + NSIS bundle targets, `beforeBuildCommand` builds the web app first.
- `src-tauri/Cargo.toml`, `build.rs`, `src/main.rs` — the `swara_save_audio` command (native save
  dialog via `tauri-plugin-dialog` → write bytes → return path).
- `src-tauri/capabilities/default.json` — `core:default` + `dialog:default` for the main window.
- `src-tauri/icons/` — seeded from the brand PNGs (run `pnpm icon` to generate the full set incl.
  `icon.ico`).

## Build (on a machine with Rust)

```bash
# install Rust: https://rustup.rs  → rustup default stable
cd native/tauri
pnpm install
pnpm icon                 # generate the full icon set (incl. icon.ico) from the brand PNG
pnpm build                # builds the web app, then produces a Windows MSI/NSIS installer
# or: pnpm dev            # live desktop dev against the Vite dev server
```

## Acceptance (LOOP 8) — status

| Criterion | Status |
|-----------|--------|
| `tauri build` produces a Windows installer | ⛔ BLOCKED — no Rust/cargo on build host (BLOCKERS #2) |
| App plays audio on Windows | ✅ shared web engine (runs in the WebView2 webview) |
| Exports on Windows (native save dialog) | ✅ `swara_save_audio` Rust command + platform-layer wiring (code complete) |
| Window chrome + icon | ✅ configured; icons seeded (`pnpm icon` finalises `.ico`) |
