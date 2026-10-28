# LOOP 23 — Printable keepsake

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** A printable sheet of the tune: the name, the melody written on a staff with sargam,
and a QR code that plays it.

**Acceptance.** A4 PNG saved via the platform layer; printing shows only the sheet; QR codes
decode — including long Indic links; notation is correct and legible for short and long tunes.

## Outline

Client-side canvas renderer; pure staff placement in `core`; bundled QR encoder (ADR-0010).

## Operate

- `core/theory.staffNote` (+ `TREBLE_BOTTOM_STEP`/`TREBLE_TOP_STEP`), hand-derived tests.
- `web/viz/keepsake.ts` (layout, staff, rests, ledgers, flags, lyrics + staggered sargam, QR with
  `compactUrl`), `web/io/print.ts`, print stylesheet, Save/Print keepsake buttons.

## Prove

- **Core:** 190 tests (+2 staffNote).
- **Visual review** of a Hindi gift (raga, sharps, ledger lines) and a 90-character sentence
  (three systems): fixed a headline/matra collision, half-empty short staves, an empty final
  measure, and colliding sargam labels.
- **QR:** the first Hindi code did **not** decode (percent-encoded Devanagari was too dense);
  after UTF-8 compaction, level L and a larger code, both sheets decode with OpenCV at 100% and
  60%. Found that qrcode-generator 2.x's types advertise a UTF-8 encoder its ESM build lacks.
- **E2E** `keepsake.spec` (3): A4 dimensions + filename, print isolates the sheet and restores the
  page, the QR's IRI form opens the same gift tune. Suite 45 green.

## Seal

- **Shipped:** the keepsake. Tagged `loop-23-done`. Decision: ADR-0010. Sample: `docs/keepsake.png`.
