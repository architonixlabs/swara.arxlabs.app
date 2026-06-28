# native/tauri — Windows (and macOS/Linux) desktop shell

Placeholder. Tauri 2 wraps the built web app (`apps/web/dist`) into a native desktop app with
a native save dialog and an MSI/NSIS installer (LOOP 8). Nothing is generated here yet.

Prerequisites (see ../../BLOCKERS.md): Rust + `rustup` and the platform build tools are **not
yet installed** on the build host. Install them before LOOP 8:

```bash
# https://rustup.rs
rustup default stable
# then, from this directory, scaffold src-tauri/ against apps/web/dist
```
