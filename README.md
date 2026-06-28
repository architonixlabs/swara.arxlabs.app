# Swara

> स्वर — _"a musical note."_ Turn a name or sentence into melodious music and exportable
> ringtones. One codebase → **Web (PWA) · Android · iOS · Windows**.

Swara maps each letter of your text to a swara (note) on a chosen scale, arranges melody,
harmony, chords and drums, and lets you export a WAV / MP3 / ringtone — fully offline,
local-first, no backend, no telemetry.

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

## Prerequisites

- **Node** ≥ 24 and **pnpm** ≥ 10 (`corepack enable` to get pnpm).
- For native targets (later LOOPS): Android Studio + SDK (Android), macOS + Xcode (iOS),
  Rust + `rustup` (Tauri/Windows). See [BLOCKERS.md](BLOCKERS.md).

## Develop

```bash
pnpm install          # install workspace deps
pnpm dev              # run the web app (Vite dev server)
pnpm build            # build core, then the web app -> apps/web/dist
pnpm test             # Vitest unit/golden tests (packages/core)
pnpm test:e2e         # Playwright web e2e (needs: pnpm exec playwright install)
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit across the workspace
pnpm format           # Prettier write
```

The green gate (must pass before any LOOP is sealed, and enforced in CI):

```bash
pnpm install && pnpm build && pnpm test && pnpm lint
```

## License

TBD (LOOP 9). Vendored `lamejs` is MIT/LGPL — bundled locally, no CDN runtime dependency.
