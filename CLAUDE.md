# Swara — project guide for AI agents

**Read [project-context.md](project-context.md) before implementing any code.** It holds the
critical, unobvious rules that keep the build green and the audio deterministic — the
`packages/core` purity boundary, no random/time in `core`, TS6 strict gotchas, build-core-before-web,
preserve-the-a11y-names, native global-bridge detection, and the LOOP/ADR/commit workflow.

Canonical docs:

- [project-context.md](project-context.md) — implementation rules (read first)
- [ARCHITECTURE.md](ARCHITECTURE.md) — system design & subsystems · [docs/adr/](docs/adr/) — decisions
- [BLOCKERS.md](BLOCKERS.md) — open prerequisites · [loops/](loops/) — build journal ·
  [CHANGELOG.md](CHANGELOG.md) · [docs/RELEASING.md](docs/RELEASING.md)

Green gate before any commit (also enforced by the Husky pre-commit hook):

```bash
pnpm i && pnpm build && pnpm test && pnpm lint
```
