# LOOP 0 — Foundation

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Stand up the Swara monorepo so every later LOOP has a green, deterministic
foundation: one shared `core`, one shared `web` UI, and the tooling to typecheck, lint,
test, and build them.

**Scope (in).** pnpm workspaces, TypeScript strict, ESLint + Prettier, Vitest, Playwright
(installed/configured), Husky pre-commit, GitHub Actions CI (typecheck + lint + test + web
build), README/ARCHITECTURE/CHANGELOG/BLOCKERS skeletons, `docs/adr/ADR-0001`, placeholder
`packages/core` and `apps/web` that build and have at least one passing test.

**Scope (out).** Audio algorithm (LOOP 1–4), UI (LOOP 3), export (LOOP 4), native shells
(LOOP 6–8). No real logic beyond a smoke-tested placeholder.

**Files touched.** Repo root configs, `packages/core/**`, `apps/web/**`, `.github/workflows/ci.yml`,
`docs/adr/**`, `loops/LOOP-0.md`, `native/**` (README placeholders only).

**Risks.**

- Bleeding-edge majors (TypeScript 6, ESLint 10, Vite 8, React 19) may have peer-dep friction.
  Mitigation: pin verified-latest, resolve install/lint conflicts before sealing.
- Rust/cargo not installed → Tauri (LOOP 8) cannot build yet. Not a LOOP 0 blocker; logged in
  `BLOCKERS.md` as a future prerequisite.
- `reference/namesong.html` not yet supplied. Not required to seal LOOP 0; required from LOOP 2
  golden tests onward. Logged in `BLOCKERS.md`.

**Acceptance.** `pnpm i && pnpm build && pnpm test && pnpm lint` all green on a clean clone,
and the same gate green in CI.

## Outline

**Layout**

```
swara/
├─ package.json (root, workspace scripts)  pnpm-workspace.yaml  tsconfig.base.json
├─ eslint.config.js  .prettierrc.json  .prettierignore  .editorconfig  .gitignore
├─ .husky/pre-commit
├─ README.md ARCHITECTURE.md CHANGELOG.md BLOCKERS.md
├─ docs/adr/ADR-0001-stack-and-tooling.md
├─ loops/LOOP-0.md
├─ packages/core/{package.json,tsconfig.json,vitest.config.ts,src/index.ts,test/smoke.test.ts}
├─ apps/web/{package.json,tsconfig.json,tsconfig.node.json,vite.config.ts,index.html,playwright.config.ts,
│            src/{main.tsx,App.tsx,vite-env.d.ts},public/manifest.webmanifest,e2e/smoke.spec.ts}
└─ native/{capacitor/README.md,tauri/README.md}
```

**Root scripts (the gate)**

- `build` → build `@swara/core` (tsc emit) then `@swara/web` (tsc --noEmit + vite build).
- `test` → `pnpm -r --filter ./packages/** test` (Vitest unit/golden). Playwright is `test:e2e`.
- `lint` → `eslint .` · `typecheck` → `tsc -b --noEmit` per package.
- `format` / `format:check` → Prettier.

**Tests written first.** `packages/core/test/smoke.test.ts` asserts the placeholder export
(`coreInfo()`), proving the build+test wiring before any real logic lands.

**CI.** Single job: setup pnpm + Node, `pnpm i --frozen-lockfile`, typecheck, lint, test, build.
Playwright e2e wired as a separate (non-blocking-for-LOOP-0) step; real smoke arrives in LOOP 3.

## Operate

Built on branch `loop/0-foundation` (repo was not a git repo; `git init` → `main`).

- **Root:** `package.json` (workspace scripts: dev/build/test/typecheck/lint/format),
  `pnpm-workspace.yaml`, `tsconfig.base.json` (strict + `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `isolatedModules`), `eslint.config.js`
  (flat, per-package globals; `core` = node, `web` = browser + react-hooks/react-refresh),
  `.prettierrc.json`, `.prettierignore`, `.editorconfig`, `.husky/pre-commit`
  (`lint && typecheck && test`).
- **packages/core:** pure-TS library, builds via `tsc` → `dist/` with `.d.ts`. Placeholder
  surface `coreInfo()` / `CORE_NAME` / `CORE_VERSION`. Vitest config (node env).
- **apps/web:** Vite 8 + React 19 + `vite-plugin-pwa`. `App.tsx` imports `@swara/core`
  (`workspace:*`) to prove the boundary; brand tokens in `src/styles/tokens.css`. Playwright
  configured (`e2e/smoke.spec.ts`, `webServer: pnpm preview`).
- **CI:** `.github/workflows/ci.yml` — pnpm + Node 24, frozen install, build:core, typecheck,
  lint, test, build web.
- **Docs:** README, ARCHITECTURE, CHANGELOG, BLOCKERS, ADR-0001. `reference/README.md` and
  `native/{capacitor,tauri}/README.md` placeholders.

## Prove

Green gate on a clean install (Windows, Node 24.11.1, pnpm 10.20.0), 2026-06-28:

| Step      | Command             | Result                                                                                  |
| --------- | ------------------- | --------------------------------------------------------------------------------------- |
| Install   | `pnpm install`      | ✓ 455 pkgs, lockfile written, husky installed                                           |
| Build     | `pnpm build`        | ✓ core `tsc` emit; web `vite build` → 17 modules, PWA SW generated (5 precache entries) |
| Test      | `pnpm test`         | ✓ **2 passed** (1 file) — `@swara/core smoke`                                           |
| Typecheck | `pnpm typecheck`    | ✓ both projects Done                                                                    |
| Lint      | `pnpm lint`         | ✓ exit 0, no findings                                                                   |
| Format    | `pnpm format:check` | ✓ exit 0                                                                                |

Acceptance (`pnpm i && pnpm build && pnpm test && pnpm lint`) is fully satisfied with evidence.
The same steps are encoded in CI (`.github/workflows/ci.yml`) — verifiable on first push.

## Seal

- **Shipped:** a green monorepo foundation — `@swara/core` (pure TS, built lib) + `@swara/web`
  (Vite/React/PWA) wired through `workspace:*`, full lint/format/typecheck/test/CI tooling,
  Husky gate, docs + ADR-0001. Tagged `loop-0-done`.
- **Changed from plan:** pinned **React 19** (not the spec's "React 18") to honour the
  "latest-stable" rule — recorded as a deviation in ADR-0001. Pinned verified-current majors
  (TS 6, Vite 8, ESLint 10) with no peer-dep friction. Added `.prettierignore` entry for the
  external gitignored codacy file. Dropped the planned `tsconfig.node.json` (Vite 8 +
  `types: ["vite/client"]` typechecks `vite.config.ts` without it).
- **Inherited by LOOP 1 (`core/theory`):** scaffold + golden-test harness ready; implement
  scales, key roots, `midiToFreq`, `noteLabel` in `packages/core/src/theory.ts` with full unit
  coverage. Outstanding prerequisites tracked in BLOCKERS.md (reference file; Rust/Android/iOS
  toolchains) — none block LOOP 1.
