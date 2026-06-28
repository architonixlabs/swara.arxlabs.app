# Changelog

All notable changes to Swara. Format loosely follows [Keep a Changelog]; LOOPS are the unit of
delivery. Each sealed LOOP adds an entry.

## [Unreleased]

### LOOP 0 — Foundation
- Initialised the Swara pnpm monorepo: `packages/core` (pure TS) + `apps/web` (Vite + React 19).
- TypeScript 6 strict, ESLint 10 (flat) + Prettier, Vitest, Playwright, Husky pre-commit.
- GitHub Actions CI: typecheck + lint + test + web build.
- Docs skeleton: README, ARCHITECTURE, BLOCKERS; `docs/adr/ADR-0001` (stack & tooling).
- Green gate established: `pnpm i && pnpm build && pnpm test && pnpm lint`.
