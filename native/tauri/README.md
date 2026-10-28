# native/tauri — Windows, macOS, and Linux desktop shell

Tauri 2 wraps the shared `apps/web/dist` UI and exposes one capability-scoped Rust command,
`swara_save_audio`, for the native save dialog.

## Committed build inputs

- `Cargo.toml`, `build.rs`, and `src/main.rs` define one binary target; there is no orphan library
  target.
- `tauri.conf.json` uses the supported bundle set for each host (`targets: "all"`) and includes
  PNG, Windows ICO, and macOS ICNS icons.
- The production CSP allows only bundled/custom-protocol content, Tauri IPC, local fonts/styles,
  and the blob/data URLs required by generated audio/cards. Remote scripts and network origins are
  not allowed.
- `capabilities/default.json` limits the main window to core and dialog permissions.

## Build and verify

```bash
pnpm install
pnpm build:core
pnpm --filter @swara/web build
pnpm --filter @swara/native-tauri check
pnpm --filter @swara/native-tauri build
```

The normal CI gate runs `cargo check` on Linux with the required WebKit packages. Tagged native
releases build the compatible formats on Windows, macOS, and Linux. This Windows workstation does
not currently have Rust, so the Rust compile and installers remain toolchain-blocked locally rather
than being claimed as locally verified.
