# Releasing Swara

Swara ships from one tag. Tagging **`vX.Y.Z`** triggers
[`.github/workflows/release.yml`](../.github/workflows/release.yml), which builds the web bundle and
publishes a GitHub Release. The **live site is self-hosted** (Docker behind a Cloudflare Tunnel) and
deployed separately via [`deploy/`](../deploy/) (`deploy.ps1` / `deploy.sh`) — the release does not
deploy the live site. Desktop and Android artifacts are gated by `ENABLE_NATIVE_RELEASE`; iOS also
requires `ENABLE_IOS_RELEASE`. Enabling a signed target without its required secrets fails early.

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

| Target                  | Job       | Output                                                                                                                                                                                    |
| ----------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web (PWA)               | `web`     | Built `apps/web/dist` zipped + attached to the **GitHub Release**. The live site is deployed separately (`deploy.ps1`).                                                                   |
| Windows / macOS / Linux | `tauri`   | Host-compatible Tauri bundles (`msi`/NSIS, dmg/app, AppImage/deb). macOS signing/notarization is applied when its Apple secrets are configured; Windows artifacts are currently unsigned. |
| Android                 | `android` | A keystore-signed release APK and Google Play bundle (AAB) with tag/run versions, attached to the Release. Store steps: [store guide](../native/capacitor/store/README.md).               |
| iOS                     | `ios`     | A signed IPA and zipped xcarchive, produced only when both native/iOS flags and all signing secrets are configured.                                                                       |

The pre-merge gate ([`ci.yml`](../.github/workflows/ci.yml)) includes web/core/OG checks, an Android
debug compile of the generated Capacitor app and local ringtone plugin, and Linux `cargo check` for
Tauri. Release signing and Apple export remain tag-only operations.

## Changing the web domain

The live site is nginx behind a Cloudflare Tunnel, not GitHub Pages. Update the tunnel hostname,
DNS record, OG service `BASE_URL`, static metadata (`CNAME`, sitemap, robots/index metadata), and
documentation together. Remove or redirect the old DNS record so it never points at an unclaimed
tenant host. Current domain: **swara.arxlabs.app**.

## Signing & secrets

Set these as GitHub **Actions secrets**; without them the native jobs build unsigned/draft.

### Windows code signing

Windows Tauri bundles are currently unsigned. Do not describe them as signed until a certificate
store import or audited custom signing command is added to the workflow and Tauri config.

### macOS notarization (Tauri)

- `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`,
  `APPLE_ID`, `APPLE_PASSWORD` (app-specific), `APPLE_TEAM_ID`.

### Android signing

- `ANDROID_KEYSTORE` — base64 of the JKS/keystore file.
- `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

The workflow decodes the keystore under `RUNNER_TEMP`; the generated Gradle project reads secrets
only from environment variables and never writes them into the repository or artifact.

### iOS signing

- Set repository variable `ENABLE_IOS_RELEASE=true` in addition to `ENABLE_NATIVE_RELEASE=true`.
- `IOS_DISTRIBUTION_CERTIFICATE` — base64 PKCS#12 distribution certificate.
- `IOS_CERTIFICATE_PASSWORD` — PKCS#12 password.
- `IOS_PROVISIONING_PROFILE` — base64 App Store provisioning profile for
  `com.architonixlabs.swara`.
- `IOS_TEAM_ID` and `IOS_SIGNING_IDENTITY` (for example, the exact identity shown by Keychain).

The job creates a temporary keychain, installs the profile, runs `xcodebuild archive`, exports with
manual App Store signing, uploads the IPA and zipped xcarchive, and removes the temporary keychain.

## Local build prerequisites (per BLOCKERS.md)

- **Android:** Android Studio + SDK + JDK 21.
- **iOS:** macOS + Xcode + Apple signing.
- **Tauri (Windows/desktop):** Rust (`rustup default stable`) + platform build deps.

## Versioning policy

SemVer. `pnpm version:set` keeps root, `packages/core`, `apps/web`, both native shells,
`tauri.conf.json`, and `Cargo.toml` in lockstep. Determinism is part of the contract: a given
version + input + settings always renders identical audio (guarded by golden tests).
