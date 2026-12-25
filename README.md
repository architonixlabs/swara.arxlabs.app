# Swara

> स्वर — _"a musical note."_ Turn a name or sentence into melodious music and exportable
> ringtones. One codebase → **Web (PWA) · Android · iOS · Windows**.

Swara maps each letter of your text to a swara (note) on a chosen scale, arranges melody,
harmony, chords and drums, and lets you export a WAV / MP3 / ringtone. The app runs **fully
offline and local-first in the browser** — no accounts, no cookies, and no client-side analytics.
The hosted site uses a tiny Open-Graph share-card service, two anonymous aggregate visit/play
counters, and a coarse operational log that contains no IPs or tune text. See
[docs/PRIVACY.md](docs/PRIVACY.md) for the exact data and retention boundaries.

Built by **Architonix Labs LLP** — _Architecting Intelligent Systems._

Production web home: **[swara.arxlabs.app](https://swara.arxlabs.app)**.

![Swara — the web app](docs/screenshot.png)

## Status

Built with the **LOOPS** methodology (see [`loops/`](loops/)) — each LOOP is one vertical,
shippable slice sealed green. See [CHANGELOG.md](CHANGELOG.md) for sealed LOOPS,
[BLOCKERS.md](BLOCKERS.md) for open prerequisites, and [docs/RELEASING.md](docs/RELEASING.md) to
cut a release.

- ✅ **LOOP 0** Foundation · ✅ **1** theory · ✅ **2** sequence (golden) · ✅ **3** engine + UI ·
  ✅ **4** export (WAV/MP3/ringtone) · ✅ **5** share + PWA
- ✅ **6** Android · ✅ **7** iOS · ✅ **8** Windows (Tauri) — scaffolded & code-complete; the
  device/installer **builds** need their toolchains (see [BLOCKERS.md](BLOCKERS.md)).
- ✅ **9** Release CI/CD · ✅ **10** Polish, a11y (WCAG 2.1 AA), docs
- ✅ **11–16** design, song structure, duet + share card, haptics, curated vibes, playful redesign
- ✅ **17** Indian scripts sound their phonetic spelling · ✅ **18** ragas, tanpura & tabla, sitar &
  bansuri, sargam, all 12 keys · ✅ **19** gift links, MIDI, typing sounds, alert tone ·
  ✅ **20** video export · ✅ **21** My tunes + compare names · ✅ **22** embeddable player, share
  target, shortcuts · ✅ **23** printable keepsake (staff + sargam + QR) · ✅ **24** Hindi UI ·
  ✅ **25** sound portrait (flower GIF, picture, video) · ✅ **26** one-stage redesign

The web app (PWA) is fully built, tested, and runnable today. The audio algorithm is locked by
golden tests; accessibility is audited (see [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md)).

**Contributing (human or AI):** read [project-context.md](project-context.md) first — the critical
implementation rules and gotchas. AI agents also auto-load it via [CLAUDE.md](CLAUDE.md).

## Architecture (short)

- [`packages/core`](packages/core) — pure, framework-free, DOM-free TypeScript: music theory,
  text→note mapping, arrangement, offline render. **The audio algorithm lives only here.**
- [`apps/web`](apps/web) — Vite + React UI (the single UI for every shell) + PWA.
- `native/capacitor` — Android + iOS shells wrapping `dist/`.
- `native/tauri` — Windows (and macOS/Linux) desktop shell wrapping `dist/`.

Full detail in [ARCHITECTURE.md](ARCHITECTURE.md).

## What you can do

- Type a name or sentence — in Latin or any of nine Indian scripts (`राम` plays exactly like `ram`)
  — and hear it as a melody on 8 Western moods or 7 ragas, with chords or a tanpura drone, a kit or
  a tabla theka, on 7 instruments including sitar and bansuri, in any of 12 keys.
- See the notes as Western names or sargam; add a duet partner; hear each note as you type.
- Watch each tune open as its own flower, and save it as a looping GIF, a picture or a video.
- Make it a gift (occasion + message in the link); compare names side by side; keep tunes in
  _My tunes_ on your device.
- Export WAV, MP3, MIDI, a ringtone or 5-second alert, a portrait video for Status/Reels, an A4
  keepsake with staff notation and a QR code, a share card, or an embeddable player.
- Use it in English or Hindi.

## Hosting, sharing & ops

- **Live** at [swara.arxlabs.app](https://swara.arxlabs.app) — self-hosted in Docker behind a
  Cloudflare Tunnel (static nginx + a small Node service for share cards & the counter). See
  [`deploy/`](deploy/) and [`deploy/REMOTE-UBUNTU.md`](deploy/REMOTE-UBUNTU.md).
- **Share links** are clean, readable paths — `/t/<name>` (duet `/t/<name>/<partner>`) — that
  reproduce the exact tune, and every link gets a **dynamic per-tune Open Graph card** so
  Facebook/WhatsApp previews show the actual melody.
- **Quality & analytics:** SonarQube static analysis ([`sonar-project.properties`](sonar-project.properties),
  `deploy/sonar-scan.*`) and self-hosted GoAccess totals derived from anonymous, coarse route logs —
  no client-side tracker, IP address, readable tune path, referrer, or user agent.

## Prerequisites

- **Node** ≥ 24 and **pnpm** ≥ 10 (`corepack enable` to get pnpm).
- For native targets (later LOOPS): Android Studio + SDK (Android), macOS + Xcode (iOS),
  Rust + `rustup` (Tauri/Windows). See [BLOCKERS.md](BLOCKERS.md).

## Develop

```bash
pnpm install          # install workspace deps
pnpm dev              # run the web app (Vite dev server)
pnpm build            # build core, web -> apps/web/dist, and the OG service
pnpm test             # core unit/golden tests + OG counter tests
pnpm test:e2e         # Playwright web e2e (needs: pnpm exec playwright install)
pnpm audit:prod       # production dependency audit (uses the operating-system CA store)
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit across the workspace
pnpm format           # Prettier write
```

The green gate (must pass before any LOOP is sealed, and enforced in CI):

```bash
pnpm install && pnpm audit:prod && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e
```

## License

**Proprietary** — Copyright © 2026 **Architonix Labs LLP**. All rights reserved. See
[LICENSE](LICENSE). The source is public for transparency; it is not licensed for reuse.
Vendored `lamejs` is MIT/LGPL — bundled locally, no CDN runtime dependency.
