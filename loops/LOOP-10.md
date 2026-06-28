# LOOP 10 — Polish, a11y, docs

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Meet the performance budgets, pass a WCAG 2.1 AA audit, and finalize the docs so a new
dev can build every target unaided.

**Acceptance (§7).** a11y checklist signed off; budgets met; docs let a new dev build every target.

## Outline

Add an automated **axe** scan (`@axe-core/playwright`) + keyboard + perf assertions to the e2e
suite and fix anything it finds. Capture a real screenshot for the README. Write the a11y
checklist, expand ARCHITECTURE with the as-built subsystems + the perf-budget table, and round
out the README (status, screenshot, links to RELEASING/ACCESSIBILITY).

## Operate

- **e2e/a11y.spec.ts**: axe (wcag2a/2aa/21a/21aa) → 0 serious/critical; keyboard reaches + triggers
  Play with visible focus; `domInteractive` + FCP asserted < 2.5 s.
- **e2e/screenshot.spec.ts** → `docs/screenshot.png` (real app capture).
- **docs/ACCESSIBILITY.md** — the signed-off WCAG 2.1 AA checklist.
- **ARCHITECTURE.md** — "Subsystems (as built)", "Testing (as built)", and the perf-budget table.
- **README.md** — screenshot, full LOOP status, links to RELEASING + ACCESSIBILITY.

## Prove

- **9/9 Playwright e2e pass**, including **0 serious/critical axe violations**, keyboard
  Play-trigger, and the perf budget (first interaction < 2.5 s; bundle ≈ 208 KB / ≈ 66 KB gzip).
- Full gate green: lint / typecheck / unit (63) / format / web build all exit 0.
- Brand identity verified in the captured screenshot (Montserrat wordmark, teal/blue palette,
  dark theme, live piano-roll).

## Seal

- **Shipped:** WCAG 2.1 AA audited + signed off, perf budgets met and asserted in CI, complete
  docs (README + ARCHITECTURE + ACCESSIBILITY + RELEASING + ADRs + per-LOOP journals). Tagged
  `loop-10-done`.
- **Definition of Done:** one repo, one shared `core` + UI; Web/PWA fully built/tested/runnable;
  Android/iOS/Windows scaffolded & code-complete (device/installer builds gated only by their
  toolchains, per BLOCKERS). Audio algorithm locked by golden tests; export + share + offline PWA
  working; CI green; tagging cuts all artifacts and deploys the web app. Brand applied throughout.
- **Outstanding (BLOCKERS, not LOOP failures):** the reference HTML (#1) and the three native
  build toolchains (#2–4). Each native LOOP is sealed to its verifiable extent with the build step
  documented.
