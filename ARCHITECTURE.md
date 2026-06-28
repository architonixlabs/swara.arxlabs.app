# Architecture

Swara is a **local-first, offline** app with no runtime backend. The engine is Web Audio +
Canvas, so the **web build is the engine for every platform**; native targets wrap the same
compiled `dist/`.

```
                       ┌──────────────────────────┐
                       │      packages/core        │  pure TS · no DOM · no React
                       │  theory · sequence ·      │  the ONLY home of the audio algorithm
                       │  arrangement · render ·   │  deterministic + golden-tested
                       │  encode-wav/mp3 · share   │
                       └────────────┬─────────────┘
                                    │ workspace:* (built to dist/)
                       ┌────────────▼─────────────┐
                       │        apps/web           │  Vite + React 19 — the single UI
                       │  LiveEngine (Web Audio) · │  consumed identically by every shell
                       │  PianoRoll (Canvas) · PWA │
                       └─────┬───────────┬─────────┘
            dist/  ──────────┘           └────────── dist/
        ┌───────────────────┐     ┌─────────────────────┐
        │ native/capacitor  │     │    native/tauri      │
        │  Android · iOS    │     │  Windows (+mac/linux)│
        └───────────────────┘     └─────────────────────┘
```

## Principles

1. **`core` is platform-agnostic.** Zero DOM, zero React, zero Web-Audio _nodes_ — only pure
   models and math. The live web engine and the offline renderers both consume the same
   `core` output, so the UI never re-implements music theory.
2. **Determinism is sacred.** Identical input + settings ⇒ identical audio bytes. Guarded by
   golden tests from LOOP 2 onward.
3. **Offline / local-first / no telemetry.** No CDN runtime dependency for core function
   (`lamejs` is vendored). PWA caches the engine + encoder.
4. **One UI, four shells.** Capacitor and Tauri wrap the exact `apps/web` build.

## Package boundaries

| Package         | May import                         | Must NOT import                             |
| --------------- | ---------------------------------- | ------------------------------------------- |
| `packages/core` | std TS only                        | DOM, React, Web Audio nodes, Node-only APIs |
| `apps/web`      | `@swara/core`, React, browser APIs | native shell internals                      |
| `native/*`      | the built `dist/`                  | `packages/core` source directly             |

## Build flow

`pnpm build` → `tsc` emits `packages/core` to `dist/` (with `.d.ts`) → `apps/web` typechecks
and `vite build` produces `apps/web/dist`. Native shells consume `apps/web/dist`.

## Determinism & testing strategy

- **Unit** (Vitest): theory + pure helpers, 100% of `core` logic.
- **Golden** (Vitest): fixed input/settings → exact MIDI/duration arrays and stable PCM hashes.
- **E2E** (Playwright): web load → type → play → settings-change smoke (from LOOP 3).
- **CI** runs typecheck + lint + test + web build on every push.

_This document grows one section per LOOP as subsystems land._
