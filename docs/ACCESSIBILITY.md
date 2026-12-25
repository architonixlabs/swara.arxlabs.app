# Accessibility — WCAG 2.1 AA checklist

Audited with `@axe-core/playwright` (wcag2a/2aa/21a/21aa tags) on the main view plus manual
keyboard and reduced-motion checks. The automated scan reports **zero WCAG 2.1 A/AA violations at
any axe impact level** (enforced in CI by `e2e/a11y.spec.ts`).

| Criterion                 | Status | Notes                                                                                                                                                                                                                     |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keyboard operable         | ✅     | All controls are native `button`/`select`/`input`/`checkbox`; Play reachable + Enter-triggerable (e2e). The guide modal traps focus and closes on Escape.                                                                 |
| Visible focus             | ✅     | `:focus-visible` outline (teal) on every interactive element (`tokens.css`).                                                                                                                                              |
| Labelled controls         | ✅     | Every `select`/range has an associated `<label htmlFor>`; the text input has a visually-hidden label; toggles use wrapping `<label>`; the flower canvas has `role="img"` + `aria-label`, and each note is a named button. |
| Name/role/value           | ✅     | Native semantics throughout; the modal is `role="dialog"` `aria-modal` `aria-labelledby`; one permanent `role="status"` line announces playing, finished and saved.                                                       |
| Color contrast (AA)       | ✅     | Text `#f4f7fb` and `#b9c7da` on the page `#0b0f1a` and cards `#1b2336`, and ink `#07150f` on teal, exceed 4.5:1. Control edges `#7384a6` exceed 3:1.                                                                      |
| Reduced motion            | ✅     | `@media (prefers-reduced-motion: reduce)` collapses animations/transitions (`tokens.css`).                                                                                                                                |
| Decorative content hidden | ✅     | The animated character ribbon is `aria-hidden` (the input + piano-roll label carry the meaning).                                                                                                                          |
| Target size / layout      | ✅     | Every control is at least 44 px high and note dots are at least 28 px apart; no sideways scroll at 320 px or 200% zoom (`e2e/redesign.spec.ts`).                                                                          |

## Re-run the audit

```bash
pnpm --filter @swara/web exec playwright install chromium   # first time
pnpm --filter @swara/web test:e2e e2e/a11y.spec.ts
```

_Last checked: LOOP 26 (2026-12-25)._
