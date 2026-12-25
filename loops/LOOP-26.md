# LOOP 26: One-stage redesign

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Make the page easy at first sight on a phone: type, play, watch it bloom, send it.

**Acceptance.** The "Checks before release" in `docs/design/UX-REDESIGN-PLAN.md`; every export, link and tune
unchanged; gate green.

## Outline

Eight simulated personas and a hostile critic agreed a plan of 20 decisions. The owner approved it with a
working preview before any code changed (ADR-0013).

## Operate

- New: `Stage`, `SendPanel`, `MiniBar`, `Disclosure`, `StatusLine`, `Icon`, `io/clipboard.ts`.
- Rewritten: `App`, `PianoRoll`, both stylesheets, all copy in English and Hindi.
- Removed: `GiftPanel`, `ShareBar`, `ExportPanel`, `Toast`. Everything they did is in `SendPanel`.
- nginx keeps request paths out of its error log.

## Prove

- **E2E:** `redesign.spec` covers the release checks. Older specs changed only where a label or place changed
  on purpose.
- **Found by the new tests:** the small Play bar slid under the pointer in the middle of a click and swallowed
  it; the "birthday" shortcut opened with the wish closed.
- **Review of the built pages:** the same simulated reviewers tested the finished build. The laptop pair
  agreed. The other three objected until six faults were fixed: no next steps when sound fails, a blank page
  from a cut emoji, a second name added onto the first in duet links, ringtone help that ignored the phone in
  hand, a name field too narrow at 200% zoom, and a focused button hidden by the Play bar. Each now has a test.
- **Server logs checked:** no tune paths or addresses in the access or error log.
- **Not proven here:** real users. The personas are simulated.

## Seal

- **Shipped:** 1.2.0. Decision: ADR-0013.
