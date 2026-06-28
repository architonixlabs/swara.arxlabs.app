# ADR-0004 — "Playful dark" redesign (claymorphism)

- **Status:** Accepted
- **Date:** 2026-06-28
- **Context LOOP:** 16

## Context

The original brand (CLAUDE.md §6) is premium / calm / structured: Montserrat + Inter, deep
blue/black, "avoid red/yellow/orange, no heavy gradients, no playful clichés." After the product
direction shifted toward **fun and shareable** (the design roundtable, then an explicit user
request to "redesign the application for a fun app"), the premium register no longer matched the
intent. The UI/UX intelligence pass recommended **Claymorphism** (soft, chunky, bubbly, rounded)
with **Fredoka + Nunito** for a music/creative toy.

## Decision

Adopt a **"playful dark" claymorphism** theme — fun, but unmistakably still Swara:

- **Type:** Fredoka (rounded display / wordmark + headings) + Nunito (warm body); JetBrains Mono
  retained for data/note labels. Self-hosted via `@fontsource` (offline, no CDN).
- **Shape:** chunky radii (14–20px, pill buttons/chips), soft double "clay" shadows, squishy
  spring press feedback (`--spring` overshoot), bouncy wordmark, hover lifts.
- **Colour:** keep the signature **dark board + teal/violet melodic circuit** (the brand asset and
  the thing that looks best on dark). Add **coral** (`--accent-3`) as the single delight accent
  (active note, toasts, the duet `×`, a "pop" word) — a deliberate, scoped exception to §6's
  "avoid red/orange".
- **Copy:** warm, first-person, playful ("a little music toy", "hear it turn into music", "Give me
  a name to play first!"), with a few tasteful emoji in prose (never as structural icons).

This **supersedes the §6 brand rules** where they conflict, at the user's explicit direction. The
Architonix Labs LLP identity remains (tagline, ownership).

## Consequences

- **Accessibility preserved:** WCAG 2.1 AA upheld — the only contrast regression (`--fg-dim` at
  4.37:1 on the raised panel) was fixed to ≥4.5:1; the axe e2e gate stays at 0 serious/critical.
  `prefers-reduced-motion` still disables the spring/entrance motion.
- **No functional/determinism change:** UI only; `packages/core` and all golden/audio tests are
  untouched. Perf budget unaffected (entrance keyframes use transform/opacity).
- **Project rules updated** (`project-context.md`) so future work follows the playful palette/type
  instead of reverting to the premium brand.
- The single "fun" accent is intentionally narrow (coral) to avoid the recommended-but-rejected
  full light-rose palette, keeping the dark circuit as the hero.
