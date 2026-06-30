# Releasing Swara

Swara ships from one tag. Tagging **`vX.Y.Z`** triggers
[`.github/workflows/release.yml`](../.github/workflows/release.yml), which builds the web bundle and
publishes a GitHub Release. The **live site is self-hosted** (Docker behind a Cloudflare Tunnel) and
deployed separately via [`deploy/`](../deploy/) (`deploy.ps1` / `deploy.sh`) — the release no longer
deploys to GitHub Pages. Native installers are **gated** behind the repo variable
`ENABLE_NATIVE_RELEASE` (they need code-signing secrets), so they skip cleanly until enabled.

## Cut a release

```bash
# 1. Bump every target's version in one shot
pnpm version:set 1.2.3            # → node scripts/version.mjs 1.2.3

# 2. Move the CHANGELOG [Unreleased] items under a new ## [1.2.3] heading, then:
git commit -am "release: v1.2.3"
git tag -a v1.2.3 -m "Swara v1.2.3"
git push origin main --tags
```

## What the tag produces

| Target                  | Job       | Output                                                                                                                  |
| ----------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| Web (PWA)               | `web`     | Built `apps/web/dist` zipped + attached to the **GitHub Release**. The live site is deployed separately (`deploy.ps1`). |
| Windows / macOS / Linux | `tauri`   | MSI + NSIS (Win), `.dmg`/`.app` (mac), AppImage/deb (Linux) via `tauri-action`. **Gated** by `ENABLE_NATIVE_RELEASE`.   |
| Android                 | `android` | `assembleRelease` APK attached to the Release. **Gated** by `ENABLE_NATIVE_RELEASE`.                                    |
| iOS                     | `ios`     | Capacitor sync; signed archive is the secret-gated step. **Gated** by `ENABLE_NATIVE_RELEASE`.                          |

The pre-merge gate ([`ci.yml`](../.github/workflows/ci.yml)) — typecheck · lint · test · web
build · e2e — must already be green; release builds assume a green `main`.

## Changing the web domain (avoid subdomain takeover)

The Pages custom domain lives in `apps/web/public/CNAME`. **Whenever you change it, clean up the
old name's DNS in the same step** — a dangling `CNAME`/`ALIAS` pointing at GitHub Pages (or any
tenant-claimable host: S3, Netlify, Heroku, Vercel…) that this repo no longer claims can be
**taken over** by anyone, who then serves content under your old, trusted name.

Checklist for a domain move (old `OLD.example` → new `NEW.example`):

1. **Before/at the same time as merging the new `CNAME`:** in the **OLD** zone, delete the
   `swara` record — or repoint it to a non-claimable destination (e.g. your own redirect host).
2. In GitHub repo **Settings → Pages**, replace the old custom domain with the new one and
   **re-verify** the domain (Settings → Pages → "Verified domains").
3. Add the new record in the **NEW** zone: `swara` → `<org>.github.io` (CNAME), then enable
   **Enforce HTTPS**.
4. _(Optional, to keep old share links alive):_ keep `OLD.example` claimed by a host you control
   that **301-redirects** to the new domain — never leave it pointing at an unclaimed Pages site.

Current domain: **swara.arxlabs.app**. Prior placeholder `swara.architonixlabs.com` was never
deployed; if a `swara` record exists in the architonixlabs.com zone, remove or repoint it per
step 1.

## Signing & secrets

Set these as GitHub **Actions secrets**; without them the native jobs build unsigned/draft.

### Windows code signing

- `WINDOWS_CERTIFICATE` (base64 PFX) + `WINDOWS_CERTIFICATE_PASSWORD`, consumed by Tauri's signer.

### macOS notarization (Tauri)

- `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`,
  `APPLE_ID`, `APPLE_PASSWORD` (app-specific), `APPLE_TEAM_ID`.

### Android signing

- Upload keystore as `ANDROID_KEYSTORE` (base64) + `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Reference it from `android/app/build.gradle`
  `signingConfigs`.

### iOS signing

- Apple Developer account + distribution cert + provisioning profile (Fastlane Match or the
  certificate/profile secrets). The CI `ios` job syncs Capacitor; `xcodebuild archive`/`exportArchive`
  is added once these secrets exist.

## Local build prerequisites (per BLOCKERS.md)

- **Android:** Android Studio + SDK + JDK 21.
- **iOS:** macOS + Xcode + Apple signing.
- **Tauri (Windows/desktop):** Rust (`rustup default stable`) + platform build deps.

## Versioning policy

SemVer. `pnpm version:set` keeps root, `packages/core`, `apps/web`, both native shells,
`tauri.conf.json`, and `Cargo.toml` in lockstep. Determinism is part of the contract: a given
version + input + settings always renders identical audio (guarded by golden tests).
