# Accessibility — WCAG 2.1 AA checklist

Audited with `@axe-core/playwright` (wcag2a/2aa/21a/21aa tags) on the main view plus manual
keyboard and reduced-motion checks. The automated scan reports **zero WCAG 2.1 A/AA violations at
any axe impact level** (enforced in CI by `e2e/a11y.spec.ts`).

| Criterion                 | Status | Notes                                                                                                                                                                                        |
| ------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keyboard operable         | ✅     | All controls are native `button`/`select`/`input`/`checkbox`; Play reachable + Enter-triggerable (e2e). The guide modal traps focus and closes on Escape.                                    |
| Visible focus             | ✅     | `:focus-visible` ring (`--focus-ring`, teal) on every interactive element (`tokens.css`).                                                                                                    |
| Labelled controls         | ✅     | Every `select`/range has an associated `<label htmlFor>`; the text input has a visually-hidden label; toggles use wrapping `<label>`; the piano-roll canvas has `role="img"` + `aria-label`. |
| Name/role/value           | ✅     | Native semantics throughout; the modal is `role="dialog"` `aria-modal` `aria-labelledby`; the toast is `role="status" aria-live="polite"`.                                                   |
| Color contrast (AA)       | ✅     | Soft-white `#F5F7FA` and steel `#B8C4D0` on midnight `#0A0A0A`/elevated `#11151A` exceed 4.5:1; accent teal and the blue primary button text exceed 4.5:1.                                   |
| Reduced motion            | ✅     | `@media (prefers-reduced-motion: reduce)` collapses animations/transitions (`tokens.css`).                                                                                                   |
| Decorative content hidden | ✅     | The animated character ribbon is `aria-hidden` (the input + piano-roll label carry the meaning).                                                                                             |
| Target size / layout      | ✅     | Buttons use comfortable padding; layout reflows responsively (grid `auto-fit`).                                                                                                              |

## Re-run the audit

```bash
pnpm --filter @swara/web exec playwright install chromium   # first time
pnpm --filter @swara/web test:e2e e2e/a11y.spec.ts
```

_Signed off: LOOP 10 (2026-06-28)._
