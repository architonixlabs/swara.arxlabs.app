# LOOP 16 — Playful redesign (claymorphism)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Redesign Swara to feel like a fun music _toy_ (per the user request + UI/UX intelligence
pass), without regressing a11y, perf, or determinism.

**Acceptance.** Distinct playful look; AA upheld (axe 0 serious/critical); perf budget held;
`core` + golden tests untouched; gate + e2e green.

## Outline

UI/UX engine recommended **Claymorphism + Fredoka/Nunito**. Keep Swara's identity — the dark board

- teal/violet melodic circuit — and apply _fun_ through shape, type, motion, a coral accent, and
  warm copy (ADR-0004). Light-rose default palette rejected; coral is the single delight pop.

## Operate

- **Fonts:** `@fontsource` Fredoka (display) + Nunito (body), JetBrains Mono retained (`fonts.ts`,
  `package.json`).
- **tokens.css:** playful-dark palette (+ `--accent-3` coral, `--sun`), chunky radii + pill,
  `--clay`/`--clay-press` soft shadows, `--spring` easing, multi-glow background.
- **app.css:** clay panels, squishy spring buttons/chips, bouncy/wiggly wordmark, hover lifts,
  coral active glyph, pop-in modals/toasts.
- **Copy:** warm/first-person across hero, How-it-works, placeholders, toasts, footer.
- **PianoRoll:** coral active node + friendlier empty state. **shareCard:** Fredoka/Nunito + the
  coral-kissed wordmark gradient.

## Prove

- Fixed the one contrast regression: `--fg-dim` 4.37→≥4.5:1 on the raised panel. **axe a11y: 0
  serious/critical.** Keyboard + perf budget green.
- **14 e2e green** (smoke, export determinism, share/duet/card, haptics, presets, a11y). 72 unit
  tests untouched (UI-only change). New `docs/screenshot.png` + `docs/share-card.png`.

## Seal

- **Shipped:** a genuinely fun, chunky, springy Swara that still reads as itself — dark circuit
  hero, teal/violet signal, coral delight. Tagged `loop-16-done`.
- **Decision recorded:** ADR-0004 supersedes the §6 premium brand; `project-context.md` brand rule
  updated so future work follows the playful direction.
