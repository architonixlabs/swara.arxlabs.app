# ADR-0001 — Stack & Tooling

- **Status:** Accepted
- **Date:** 2026-06-28
- **Context LOOP:** 0 (Foundation)

## Context

Swara is a local-first, offline-capable app that turns text into music and exportable
ringtones, shipping from **one codebase** to **Web (PWA), Android, iOS, and Windows**. The
engine is Web Audio + Canvas, so the web build is the engine for every platform; native
targets wrap the same `dist/`. The build prompt (CLAUDE.md §2) mandates the stack and requires
pinning **verified latest-stable** versions ("Do not invent versions").

## Decision

**Architecture**

- Platform-agnostic **`packages/core`** — pure TypeScript, zero DOM, zero React. Holds all
  music theory, the text→note mapping, arrangement, and offline render orchestration.
- **`apps/web`** — the single React UI used by all shells (Vite build → `dist/`).
- **`native/capacitor`** (Android + iOS) and **`native/tauri`** (Windows) wrap `dist/`.
- Monorepo via **pnpm workspaces**.

**Toolchain (versions verified against the npm registry on 2026-06-28)**

| Tool                 | Version  | Notes                              |
| -------------------- | -------- | ---------------------------------- |
| Node                 | 24.11.1  | local; CI pins via `.nvmrc`/action |
| pnpm                 | 10.20.0  | workspace manager                  |
| TypeScript           | ^6.0.3   | `strict` everywhere                |
| Vite                 | ^8.1.0   | web bundler                        |
| React / React-DOM    | ^19.2.7  | see deviation below                |
| @vitejs/plugin-react | ^6.0.3   |                                    |
| vite-plugin-pwa      | ^1.3.0   | installable offline PWA (LOOP 5)   |
| Vitest               | ^4.1.9   | unit + golden tests                |
| @playwright/test     | ^1.61.1  | web e2e                            |
| ESLint               | ^10.6.0  | flat config                        |
| typescript-eslint    | ^8.62.0  | TS lint rules                      |
| Prettier             | ^3.9.1   | formatting                         |
| Husky                | ^9.1.7   | pre-commit gate                    |
| Zustand              | ^5.0.14  | lightweight state (LOOP 3)         |
| lamejs               | vendored | MP3 export, no CDN (LOOP 4)        |

## Consequences / Deviations from the prompt

1. **React 19 instead of "React 18".** CLAUDE.md §2 names React 18 but also mandates "pin
   latest stable … verify each tool's current major before pinning." These conflict; the
   latest-stable directive and forward-compatibility win. React 19 is stable, fully supported
   by Vite 8 / `@vitejs/plugin-react` 6, and introduces no blocker for a Web-Audio + Canvas app.
2. **Rust/cargo not yet installed.** Required only for Tauri (LOOP 8). Logged in `BLOCKERS.md`
   as a future prerequisite; does not affect LOOP 0–7.
3. **lamejs vendored, not installed from a CDN** (guardrail §9): bundled locally in LOOP 4.
4. **`core` builds to `dist/` (tsc emit)** and `web` consumes it via `workspace:*` exports, so
   the library boundary stays real and DOM-free rather than leaking source into the app build.

## Alternatives considered

- **Next.js / Remix** — rejected: requires a server runtime; Swara is fully offline/local-first.
- **Web Components instead of React** — rejected: React + Vite gives the fastest path to a
  shared UI wrapped by Capacitor/Tauri, and the team standard is React.
- **Electron for desktop** — rejected in favour of Tauri 2 (smaller binary, Rust core, also
  yields macOS/Linux). Per §2.
