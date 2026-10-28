# LOOP 21 — My tunes & compare names

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Keep the tunes you make (no account), and hear several names side by side — the
"choosing a baby's name" use case.

**Acceptance.** Saved tunes survive reloads, reopen exactly and can be removed; corrupt storage
never breaks the app; the comparer plays names in turn in the current vibe and can adopt one;
gate + e2e + axe green.

## Outline

Device-local `localStorage` holding canonical `/t/…` paths, re-validated by the hardened share
decoder on load (no new parser, no new trust boundary). Comparison reuses the live engine with a
resolvable "listen" that reports whether it finished or was interrupted.

## Operate

- `state/library.ts` (load/add/remove, 50-entry cap, every storage call guarded);
  store `library`, `saveCurrent`, `removeSaved`; "♡ Save to My tunes" in the keepsake.
- `MyTunes` panel (occasion emoji, mood · instrument · bpm, Open/Remove).
- `CompareNames`: four slots, contour sparkline + note count, per-name listen/use, "Listen to
  all" with stop; any main playback cancels a comparison.

## Prove

- **E2E** `library.spec` (3): save → reload → reopen restores the Raga dawn vibe → remove;
  corrupt/foreign storage entries are skipped; compare counts (आरव plays as "arav", 4 notes vs
  "Aarav" 5), plays rows in turn, stops, adopts "Vihaan". Suite 36 green incl. axe.
- Visual review at 1000 px and 375 px; My tunes given the shared clay-panel style.

## Seal

- **Shipped:** My tunes and Compare names. Tagged `loop-21-done`. No ADR: no algorithm or
  contract change (privacy unchanged — data stays on the device).
