# LOOP 9 — Release & CI/CD

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Per-target CI/CD: tagging `vX.Y.Z` builds the web deploy + Android/iOS artifacts +
Tauri installers; versioning across all targets; signing docs.

**Acceptance (§7).** Tagging `vX.Y.Z` produces all artifacts; web auto-deploys to `<APP_DOMAIN>`.

## Outline

Add `release.yml` (on `tag v*.*.*`) with four jobs — web (Pages deploy), tauri (3-OS installer
matrix via `tauri-action`), android (`assembleRelease` APK), ios (Capacitor sync + signed archive
gated on Apple secrets). Pages serves the custom domain via `apps/web/public/CNAME`. A
`scripts/version.mjs` bumps every target in lockstep; `docs/RELEASING.md` documents the flow and
all signing secrets.

## Operate

- **.github/workflows/release.yml**: `web` (build → upload-pages-artifact → deploy-pages),
  `tauri` (windows/macos/ubuntu matrix, rust toolchain, Linux deps, `tauri-action` draft release),
  `android` (JDK 21 + Android SDK + Gradle `assembleRelease` → release asset), `ios`
  (macOS, Capacitor sync; xcodebuild archive documented as secret-gated).
- **apps/web/public/CNAME** = `swara.architonixlabs.com` (verified copied into `dist/`).
- **scripts/version.mjs** + `pnpm version:set` — bumps root, core, web, both native shells,
  `tauri.conf.json`, and `Cargo.toml` (`[package]` version) from one semver arg.
- **docs/RELEASING.md** — cut-a-release steps, the artifact matrix, and Windows/macOS/Android/iOS
  signing secrets.

## Prove

- `pnpm version:set 0.0.0` runs clean across all six manifests + Cargo.toml (validated, idempotent).
- JS gate green: lint (now covering `scripts/**`) / typecheck / unit (63) / format / web build all
  exit 0; the web build emits `dist/CNAME` so Pages serves `<APP_DOMAIN>`.
- Workflow authored against current actions (`tauri-action@v0`, `deploy-pages@v4`,
  `setup-android@v3`, `action-gh-release@v2`). End-to-end artifact production runs in GitHub CI
  (toolchains provided by runners), not on this host.

## Seal

- **Shipped:** one-tag release pipeline for all four targets + auto web deploy, lockstep
  versioning, and full signing docs. Tagged `loop-9-done`.
- **Changed from plan:** web deploy targets **GitHub Pages** with a `CNAME` (a concrete,
  swappable mechanism for `<APP_DOMAIN>`); the iOS archive step is intentionally secret-gated so
  an unsigned CI run doesn't fail the release.
- **Inherited by LOOP 10:** with release wired, the final LOOP focuses on a11y (WCAG 2.1 AA),
  perf budgets, and the docs/brand pass.
