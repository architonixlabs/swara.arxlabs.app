# BLOCKERS

Open items that gate a specific LOOP but do not block the current one. Each continues with the
next independent LOOP per the LOOPS methodology.

| #   | LOOP gated | Blocker                                                                                                                                                                                                                     | Status                                 | Action needed                                                                                   |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | LOOP 2+    | `reference/namesong.html` (behavioural source of truth) not yet supplied. The §4 spec is sufficient to implement and golden-test the algorithm, but the port cannot be diffed against the original until the file is added. | OPEN                                   | User drops `reference/namesong.html` into the repo.                                             |
| 2   | LOOP 8     | Rust/cargo is not installed on this workstation, so Tauri source and installers cannot be compiled locally. CI runs Linux `cargo check`; tagged native releases build on all three desktop runner OSes.                     | OPEN (local toolchain)                 | Install Rust, then run `pnpm --filter @swara/native-tauri check` and a host-native `build`.     |
| 3   | LOOP 6     | The integrated Android plugin can be compiled in CI, but its permission/MediaStore behavior is not yet verified on physical Android 9 and current Android devices.                                                          | OPEN (device verification)             | Run the debug app on representative devices and exercise allow/deny/retry ringtone flows.       |
| 4   | LOOP 7     | Local iOS builds require macOS + Xcode. Signed CI archives additionally require `ENABLE_IOS_RELEASE` and the documented certificate/profile secrets.                                                                        | OPEN (credentials/device verification) | Configure release secrets, run a tagged archive, then install/TestFlight-test the exported IPA. |

| 5 | LOOP 22 | The nginx changes (framing maps for `/embed/`, new analytics/cache classes) could not be validated on this workstation — no Docker/nginx. | RESOLVED 2026-10-29 | Verified on a staging stack on the Docker host: `nginx -t` OK; `/embed/` → `frame-ancestors *`, no XFO; all other paths `'none'` + DENY; full e2e suite green against it. |
| 6 | LOOP 18 | Product decision: the existing Western mix flat-tops (≈20k samples pinned at full scale on a default render). Fixing it changes every existing tune's sound/bytes. | OPEN (decision) | Decide whether to add headroom to the Western voices (new ADR + golden/render updates). |

_Last updated: 2026-10-29 (v1.1 feature LOOPs)._
