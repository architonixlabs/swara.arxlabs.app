# LOOP 11 — Design pass: look & feel

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Make it instantly clear _what Swara does_, and finalize a distinctive, fun, interactive
look & feel — without breaking the algorithm, a11y, or tests.

**Acceptance.** A first-time visitor understands the product in one glance; the UI is on-brand and
lively; the full gate + 9 e2e (incl. axe AA + perf) stay green.

## Outline

Design thesis: Swara turns letters into music, so the **signature element makes that transformation
visible** — render the tune as a "melodic circuit" (notes = nodes, wired by teal→violet signal
traces, a playhead pulse flowing note-to-note). This fuses the Architonix brand (node networks /
circuit traces) with the subject (melody). Add a one-line hero thesis and a **How it works**
section whose three steps encode the real algorithm. Self-host the brand fonts (offline-safe).

## Operate

- **Fonts:** self-hosted Montserrat / Inter / JetBrains Mono via `@fontsource` (bundled, no CDN);
  `styles/fonts.css`. JetBrains Mono carries data/labels (BPM, note names) — the "instrument" voice.
- **tokens.css:** deepened board palette, ambient blue/violet radial background, the single
  sanctioned `--signal` gradient, glow + motion tokens.
- **PianoRoll → Melodic Circuit:** canvas nodes + gradient signal traces + glowing active node +
  eased traveling playhead pulse; mono octave labels; reduced-motion aware (static draw, no rAF).
- **App:** gradient `SWARA` wordmark with letter drop-in, a plain-language **thesis**, a circuit
  hairline, the instrument panel (big input + signal Play button), a live `15 notes · 96 bpm`
  readout, and the new **HowItWorks** section. Micro-interactions on buttons/inputs.
- Preserved every accessible name (heading "Swara" via `aria-label`; the circuit's `role="img"`
  label updated to "Melodic circuit …", e2e updated to match).

## Prove

- Full gate green: lint / typecheck / format / unit (63) / web build all exit 0.
- **9/9 Playwright e2e pass**, including **0 serious/critical axe violations** and the perf budget
  (first interaction < 2.5 s) — the redesign keeps AA and speed.
- New hero screenshot (`docs/screenshot.png`) shows the gradient wordmark, thesis, and the live
  melodic circuit with a glowing playhead.

## Seal

- **Shipped:** a distinctive, on-brand, interactive UI that explains itself at a glance. Tagged
  `loop-11-done`.
- **One risk, justified:** the melodic-circuit signal trace is the single sanctioned gradient and
  the page's memorable element; everything around it stays quiet (brand palette, no red/yellow).
- **Determinism untouched:** UI-only; `core` and the audio algorithm are unchanged, golden tests
  still pass.
